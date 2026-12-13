import { spawnSync } from "node:child_process";
import path from "node:path";
import { factoryRoot } from "../src/brand/load";
import type { DayPlan, RenderJob } from "../src/autopilot/plan";
import { produceArgs } from "../src/autopilot/plan";

function endpoint(base: string, pathname: string): string {
  const url = new URL(base);
  url.pathname = pathname;
  url.search = "";
  url.hash = "";
  return url.toString();
}

function bearer(token: string): Headers {
  return new Headers({ authorization: `Bearer ${token}` });
}

async function readPlan(base: string, token: string): Promise<DayPlan> {
  const response = await fetch(endpoint(base, "/v1/plan"), { headers: bearer(token) });
  if (!response.ok) throw new Error(`plan request failed (${response.status})`);
  return (await response.json()) as DayPlan;
}

async function postJob(base: string, token: string, id: string, action: "claim" | "complete" | "fail", error?: string): Promise<boolean> {
  const headers = bearer(token);
  if (action === "fail") headers.set("content-type", "application/json");
  const response = await fetch(endpoint(base, `/v1/jobs/${encodeURIComponent(id)}/${action}`), {
    method: "POST",
    headers,
    body: action === "fail" ? JSON.stringify({ error: error ?? "render failed" }) : undefined,
  });
  if (response.status === 409 && action === "claim") return false;
  if (!response.ok) throw new Error(`${action} failed (${response.status})`);
  return true;
}

function renderJob(job: RenderJob): number {
  const tsx = path.join(factoryRoot, "node_modules", "tsx", "dist", "cli.mjs");
  const result = spawnSync(process.execPath, [tsx, path.join(factoryRoot, "scripts", "produce.ts"), ...produceArgs(job)], {
    cwd: factoryRoot,
    stdio: "inherit",
    env: process.env,
  });
  return result.status ?? 1;
}

async function main(): Promise<void> {
  if (process.argv.includes("--dry-run")) {
    console.log("dry-run sync-from-cloud (no network, no render)");
    return;
  }

  const base = process.env.AUTOPILOT_URL?.trim() ?? "";
  const token = process.env.AUTOPILOT_TOKEN?.trim() ?? "";
  if (!base || !token) {
    console.error("Set AUTOPILOT_URL and AUTOPILOT_TOKEN in the user environment. They are not stored in the repo.");
    process.exitCode = 1;
    return;
  }

  let host = base;
  try {
    host = new URL(base).host;
  } catch {
    console.error("AUTOPILOT_URL must be an absolute URL.");
    process.exitCode = 1;
    return;
  }

  const plan = await readPlan(base, token);
  console.log(`sync ${plan.date} from ${host} (${plan.jobs.length} jobs)`);
  for (const job of plan.jobs) {
    if (job.status === "done") {
      console.log(`skip ${job.id} (done)`);
      continue;
    }
    const claimed = await postJob(base, token, job.id, "claim");
    if (!claimed) {
      console.log(`skip ${job.id} (claimed)`);
      continue;
    }
    const code = renderJob(job);
    if (code === 0) {
      await postJob(base, token, job.id, "complete");
      console.log(`done ${job.id}`);
    } else {
      await postJob(base, token, job.id, "fail", `produce exited ${code}`);
      console.error(`failed ${job.id} (exit ${code})`);
      process.exitCode = code;
      return;
    }
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "sync failed";
  console.error(message);
  process.exitCode = 1;
});
