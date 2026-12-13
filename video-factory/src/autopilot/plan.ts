import { pragueDay } from "../format";

export type JobStatus = "pending" | "claimed" | "done" | "failed";

export type RenderJob = {
  id: string;
  brand: "burnorwish" | "vialongevita";
  count: number;
  lang: string;
  audio: "webaudio";
  status: JobStatus;
  error?: string;
  claimedAt?: string;
  finishedAt?: string;
};

export type DayPlan = {
  date: string;
  jobs: RenderJob[];
};

export const CLAIM_STALE_MS = 6 * 60 * 60 * 1000;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function pragueDateKey(now = new Date()): string {
  return pragueDay(now);
}

/** Standing daily pair: 7 English Burn or Wish, then 7 Czech Via Longe Vita. */
export function dailyJobs(day: string): RenderJob[] {
  if (!DAY.test(day)) throw new Error(`day must be YYYY-MM-DD (got ${day})`);
  return [
    {
      id: `${day}:burnorwish`,
      brand: "burnorwish",
      count: 7,
      lang: "en",
      audio: "webaudio",
      status: "pending",
    },
    {
      id: `${day}:vialongevita`,
      brand: "vialongevita",
      count: 7,
      lang: "cs",
      audio: "webaudio",
      status: "pending",
    },
  ];
}

export function emptyPlan(day: string): DayPlan {
  return { date: day, jobs: dailyJobs(day) };
}

export function produceArgs(job: Pick<RenderJob, "brand" | "count" | "lang" | "audio">): string[] {
  return [`--brand=${job.brand}`, `--count=${String(job.count)}`, `--lang=${job.lang}`, `--audio=${job.audio}`];
}

export function jobDay(id: string): string | null {
  const day = id.slice(0, 10);
  if (!DAY.test(day) || id[10] !== ":") return null;
  return day;
}

export function updateJob(
  plan: DayPlan,
  id: string,
  action: "claim" | "complete" | "fail",
  nowIso: string,
  error?: string,
): { ok: true; plan: DayPlan; job: RenderJob } | { ok: false; status: number; error: string } {
  const index = plan.jobs.findIndex((job) => job.id === id);
  if (index < 0) return { ok: false, status: 404, error: "unknown job" };
  const job = plan.jobs[index];
  if (!job) return { ok: false, status: 404, error: "unknown job" };
  if (job.status === "done") return { ok: false, status: 409, error: "job already finished" };

  if (action === "claim" && job.status === "claimed" && job.claimedAt) {
    const age = Date.parse(nowIso) - Date.parse(job.claimedAt);
    if (Number.isFinite(age) && age >= 0 && age < CLAIM_STALE_MS) {
      return { ok: false, status: 409, error: "job is already claimed" };
    }
  }

  const next: RenderJob =
    action === "fail"
      ? {
          ...job,
          status: "failed",
          finishedAt: nowIso,
          error: (error ?? "render failed").replace(/\s+/g, " ").slice(0, 240),
        }
      : action === "complete"
        ? { ...job, status: "done", finishedAt: nowIso, error: undefined }
        : { ...job, status: "claimed", claimedAt: nowIso, error: undefined };

  const jobs = plan.jobs.slice();
  jobs[index] = next;
  return { ok: true, plan: { ...plan, jobs }, job: next };
}
