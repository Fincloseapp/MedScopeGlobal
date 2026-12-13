import { emptyPlan, jobDay, pragueDateKey, updateJob, type DayPlan } from "./plan";

export interface JobStore {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

export type AutopilotEnv = {
  AUTOPILOT_TOKEN?: string;
  JOBS: JobStore;
};

export class MemoryJobStore implements JobStore {
  private readonly values = new Map<string, string>();

  async get(key: string): Promise<string | null> {
    return this.values.get(key) ?? null;
  }

  async put(key: string, value: string): Promise<void> {
    this.values.set(key, value);
  }
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

function planKey(date: string): string {
  return `plan:${date}`;
}

function readPlan(raw: string | null, date: string): DayPlan | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as DayPlan;
    if (!value || value.date !== date || !Array.isArray(value.jobs)) return null;
    return value;
  } catch {
    return null;
  }
}

export function tokensMatch(left: string, right: string): boolean {
  const encoder = new TextEncoder();
  const a = encoder.encode(left);
  const b = encoder.encode(right);
  const length = Math.max(a.length, b.length);
  let diff = a.length === b.length ? 0 : 1;
  for (let i = 0; i < length; i += 1) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

function authorized(request: Request, env: AutopilotEnv): Response | null {
  const token = env.AUTOPILOT_TOKEN?.trim() ?? "";
  if (!token) return json({ error: "autopilot token is not configured" }, 503);
  const header = request.headers.get("authorization") ?? "";
  const presented = header.startsWith("Bearer ") ? header.slice("Bearer ".length) : "";
  if (!presented || !tokensMatch(presented, token)) return json({ error: "unauthorized" }, 401);
  return null;
}

export async function ensureDailyPlan(env: AutopilotEnv, now = new Date()): Promise<DayPlan> {
  const date = pragueDateKey(now);
  const key = planKey(date);
  const existing = readPlan(await env.JOBS.get(key), date);
  if (existing) return existing;
  const plan = emptyPlan(date);
  await env.JOBS.put(key, JSON.stringify(plan));
  return plan;
}

async function loadPlan(env: AutopilotEnv, date: string): Promise<DayPlan> {
  const key = planKey(date);
  const existing = readPlan(await env.JOBS.get(key), date);
  if (existing) return existing;
  const plan = emptyPlan(date);
  await env.JOBS.put(key, JSON.stringify(plan));
  return plan;
}

export async function handleAutopilotRequest(request: Request, env: AutopilotEnv, now = new Date()): Promise<Response> {
  const url = new URL(request.url);
  if (request.method === "GET" && url.pathname === "/health") {
    return json({ ok: true, service: "synaptica-video-autopilot" });
  }

  const denied = authorized(request, env);
  if (denied) return denied;

  if (request.method === "GET" && url.pathname === "/v1/plan") {
    const requested = url.searchParams.get("date") ?? pragueDateKey(now);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(requested)) return json({ error: "date must be YYYY-MM-DD" }, 400);
    const plan = await loadPlan(env, requested);
    return json(plan);
  }

  const match = /^\/v1\/jobs\/([^/]+)\/(claim|complete|fail)$/.exec(url.pathname);
  if (!match || request.method !== "POST") return json({ error: "not found" }, 404);

  const id = decodeURIComponent(match[1] ?? "");
  const action = match[2];
  if (action !== "claim" && action !== "complete" && action !== "fail") return json({ error: "not found" }, 404);
  const day = jobDay(id);
  if (!day) return json({ error: "unknown job" }, 404);

  const plan = await loadPlan(env, day);
  let failError: string | undefined;
  if (action === "fail") {
    const body: unknown = await request.json().catch(() => null);
    const raw = body && typeof body === "object" && "error" in body ? (body as { error?: unknown }).error : undefined;
    failError = typeof raw === "string" ? raw : undefined;
  }
  const updated = updateJob(plan, id, action, now.toISOString(), failError);
  if (!updated.ok) return json({ error: updated.error }, updated.status);
  await env.JOBS.put(planKey(day), JSON.stringify(updated.plan));
  return json({ job: updated.job });
}
