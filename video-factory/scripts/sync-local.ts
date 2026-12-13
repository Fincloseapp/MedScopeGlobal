import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { batchLayout, keysFromList } from "../src/autopilot/desk";
import { VIDEOS_BUCKET_NAME } from "../src/autopilot/loops";
import { factoryRoot } from "../src/brand/load";
import { userDesktopDir } from "../src/project/desktop";

function runWrangler(args: string[]): { status: number; stdout: string; stderr: string } {
  const result = spawnSync("npx", ["wrangler", ...args], {
    cwd: factoryRoot,
    encoding: "utf8",
    shell: true,
    env: process.env,
  });
  return { status: result.status ?? 1, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
}

function place(root: string, relative: string): string {
  return path.join(root, ...relative.split("/"));
}

function main(): void {
  if (process.argv.includes("--dry-run")) {
    console.log("dry-run sync-local (no download)");
    return;
  }
  const desktop = userDesktopDir();
  const currentRoot = path.join(desktop, "AKTUALNI-DAVKA");
  const archiveRoot = path.join(desktop, "BACKUP-ARCHIV");
  const listed = runWrangler(["r2", "object", "list", VIDEOS_BUCKET_NAME, "--prefix=batches/", "--remote"]);
  if (listed.status !== 0) {
    console.error(listed.stderr.trim() || "Could not list batches. wrangler must already be logged in.");
    process.exitCode = listed.status;
    return;
  }
  const keys = keysFromList(listed.stdout);
  if (keys.length === 0) {
    console.log("No batches in R2 yet.");
    return;
  }
  const current = new Set(batchLayout(keys).current);
  for (const key of keys) {
    const relative = key.slice("batches/".length);
    const archiveFile = place(archiveRoot, relative);
    fs.mkdirSync(path.dirname(archiveFile), { recursive: true });
    const downloaded = runWrangler(["r2", "object", "get", `${VIDEOS_BUCKET_NAME}/${key}`, `--file=${archiveFile}`, "--remote"]);
    if (downloaded.status !== 0) {
      console.error(downloaded.stderr.trim() || `download failed for ${key}`);
      process.exitCode = downloaded.status;
      return;
    }
    if (current.has(relative)) {
      const currentFile = place(currentRoot, relative);
      fs.mkdirSync(path.dirname(currentFile), { recursive: true });
      fs.copyFileSync(archiveFile, currentFile);
      console.log(`current ${currentFile}`);
    }
    console.log(`archive ${archiveFile}`);
  }
}

main();
