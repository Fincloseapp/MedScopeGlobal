import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { synthesizeBed } from "../src/audio/bed";
import { findChrome } from "../src/audio/chrome";
import { muxAudio } from "../src/audio/mux";
import { BASE_LOOPS, LOOP_FRAMES, LOOP_SECONDS, VIDEOS_BUCKET_NAME, VITA_LOOPS, loopObjectKey, type BaseLoop } from "../src/autopilot/loops";
import { factoryRoot, loadBrand } from "../src/brand/load";
import type { FactoryProps } from "../src/types";

const chromiumOptions = {
  gl: "swiftshader" as const,
  enableMultiProcessOnLinux: true,
};

function runWrangler(args: string[]): number {
  const result = spawnSync("npx", ["wrangler", ...args], {
    cwd: factoryRoot,
    stdio: "inherit",
    shell: true,
    env: process.env,
  });
  return result.status ?? 1;
}

async function renderAndUpload(
  serveUrl: string,
  chrome: string | null,
  outDir: string,
  loop: BaseLoop,
  brandId: string,
  compositionId: string,
): Promise<number> {
  const brand = loadBrand(brandId);
  const props: FactoryProps = {
    brand,
    hook: "",
    tension: "",
    payoff: "",
    typedText: "",
    highlightPhrases: [],
    seed: loop.seed,
    durationInFrames: LOOP_FRAMES,
    easing: "smooth",
    grade: { contrast: 1, saturate: 1, brightness: 1, hueRotate: 0 },
    ritualMode: loop.ritual,
    textFree: true,
  };
  const file = path.join(outDir, `${loop.id}.mp4`);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "vf-loop-"));
  try {
    console.log(`render ${loop.id}`);
    const composition = await selectComposition({
      serveUrl,
      id: compositionId,
      inputProps: props,
      browserExecutable: chrome ?? null,
      chromiumOptions,
      chromeMode: "chrome-for-testing",
    });
    await renderMedia({
      composition,
      serveUrl,
      codec: "h264",
      outputLocation: path.join(tmp, "silent.mp4"),
      inputProps: props,
      browserExecutable: chrome ?? null,
      chromiumOptions,
      chromeMode: "chrome-for-testing",
      imageFormat: "jpeg",
      jpegQuality: 88,
      x264Preset: "veryfast",
      concurrency: 2,
      overwrite: true,
    });
    const wav = path.join(tmp, "bed.wav");
    await synthesizeBed({
      duration: LOOP_SECONDS,
      seed: loop.seed,
      outPath: wav,
      prefer: "webaudio",
      chrome,
      ritual: loop.ritual,
    });
    await muxAudio(path.join(tmp, "silent.mp4"), wav, file);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  const key = loopObjectKey(loop.id);
  const code = runWrangler([
    "r2",
    "object",
    "put",
    `${VIDEOS_BUCKET_NAME}/${key}`,
    `--file=${file}`,
    "--content-type=video/mp4",
    "--remote",
  ]);
  if (code === 0) console.log(`uploaded ${key}`);
  return code;
}

async function main(): Promise<void> {
  for (const loop of [...BASE_LOOPS, ...VITA_LOOPS]) {
    console.log(`${loop.mode} ${LOOP_SECONDS}s text-free audio ${loopObjectKey(loop.id)}`);
  }
  if (process.argv.includes("--dry-run")) return;

  const outDir = path.join(factoryRoot, "output", "base-loops");
  fs.mkdirSync(outDir, { recursive: true });
  const chrome = findChrome();
  console.log(chrome ? `Chrome: ${chrome}` : "Chrome: not found, Remotion will use its own browser if needed");
  const serveUrl = await bundle({ entryPoint: path.join(factoryRoot, "src/index.ts") });
  for (const loop of BASE_LOOPS) {
    const code = await renderAndUpload(serveUrl, chrome, outDir, loop, "burnorwish", "RitualSplit");
    if (code !== 0) {
      process.exitCode = code;
      return;
    }
  }
  for (const loop of VITA_LOOPS) {
    const code = await renderAndUpload(serveUrl, chrome, outDir, loop, "vialongevita", "EditorialShock");
    if (code !== 0) {
      process.exitCode = code;
      return;
    }
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "build-loops failed");
  process.exitCode = 1;
});
