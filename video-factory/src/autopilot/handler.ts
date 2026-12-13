import { publishTick, type PublishEnv } from "./publish";

export function tokensMatch(left: string, right: string): boolean {
  const encoder = new TextEncoder();
  const a = encoder.encode(left);
  const b = encoder.encode(right);
  const length = Math.max(a.length, b.length);
  let diff = a.length === b.length ? 0 : 1;
  for (let i = 0; i < length; i += 1) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

export type AutopilotEnv = PublishEnv & {
  AUTOPILOT_TOKEN?: string;
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

function authorized(request: Request, env: AutopilotEnv): Response | null {
  const token = env.AUTOPILOT_TOKEN?.trim() ?? "";
  if (!token) return json({ error: "autopilot token is not configured" }, 503);
  const header = request.headers.get("authorization") ?? "";
  const presented = header.startsWith("Bearer ") ? header.slice("Bearer ".length) : "";
  if (!presented || !tokensMatch(presented, token)) return json({ error: "unauthorized" }, 401);
  return null;
}

export async function handleAutopilotRequest(request: Request, env: AutopilotEnv, now = new Date()): Promise<Response> {
  const url = new URL(request.url);
  if (request.method === "GET" && url.pathname === "/health") {
    return json({ ok: true, service: "synaptica-video-autopilot" });
  }

  const trigger = url.pathname === "/trigger" && (request.method === "GET" || request.method === "POST");
  if (!trigger) return json({ error: "not found" }, 404);

  const denied = authorized(request, env);
  if (denied) return denied;

  const result = await publishTick(env, now);
  return json(result.body, result.status);
}
