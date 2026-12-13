import { spawnSync } from "node:child_process";
import path from "node:path";
import { factoryRoot } from "../src/brand/load";
import { dailyJobs, pragueDateKey, produceArgs, type RenderJob } from "../src/autopilot/plan";

function tsxBin(): string {
  return path.join(factoryRoot, "node_modules", "tsx", "dist", "cli.mjs");
}

export function runProduce(job: RenderJob): number {
  const result = spawnSync(process.execPath, [tsxBin(), path.join(factoryRoot, "scripts", "produce.ts"), ...produceArgs(job)], {
    cwd: factoryRoot,
    stdio: "inherit",
    env: process.env,
  });
  return result.status ?? 1;
}

function main(): void {
  const jobs = dailyJobs(pragueDateKey());
  const dryRun = process.argv.includes("--dry-run");
  for (const job of jobs) {
    const args = produceArgs(job).join(" ");
    if (dryRun) {
      console.log(`dry-run produce ${args}`);
      continue;
    }
    console.log(`render-base-loops ${job.id} ${args}`);
    const code = runProduce(job);
    if (code !== 0) {
      process.exitCode = code;
      return;
    }
  }
}

main();
