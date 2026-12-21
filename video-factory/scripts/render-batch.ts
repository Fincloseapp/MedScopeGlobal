import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { synthesizeBed } from "../src/audio/bed";
import { findChrome } from "../src/audio/chrome";
import { muxAudio } from "../src/audio/mux";
import { loadBatch, type BatchSpec } from "../src/batches/load";
import { factoryRoot, loadBrand } from "../src/brand/load";
import { brandProjectDir } from "../src/project/desktop";
import { writeProjectNotes } from "../src/project/notes";
import { hashText } from "../src/comments/templates";
import { appendCaptions, type CaptionRow } from "../src/captions";
import { FPS, padVideoIndex, pragueDay } from "../src/format";
import { writeScheduleFiles, type ScheduleVideo } from "../src/schedule/write";
import { videosFromCaptions } from "./export-schedule";
import { compositionForTemplate } from "../src/templates/registry";
import type { AudioEngine, FactoryProps, RitualMode } from "../src/types";
import { makeRng, rollVariation } from "../src/variation";

const chromiumOptions = {
  gl: "swiftshader" as const,
  enableMultiProcessOnLinux: true,
};

const DEFAULT_BATCHES = ["batches/burnorwish-secret-ras.json", "batches/vialongevita-issue.json"];

function parseBatchArgs(argv: string[]): { files: string[]; audio: AudioEngine | "auto" } {
  const files: string[] = [];
  let audio: AudioEngine | "auto" = "pcm";
  for (const arg of argv) {
    if (arg.startsWith("--audio=")) {
      const value = arg.slice("--audio=".length);
      if (value !== "auto" && value !== "webaudio" && value !== "lavfi" && value !== "pcm") {
        throw new Error(`Unknown --audio=${value}`);
      }
      audio = value;
    } else if (arg.startsWith("--")) {
      throw new Error(`Unknown argument ${arg}`);
    } else {
      files.push(arg);
    }
  }
  return { files: files.length > 0 ? files : DEFAULT_BATCHES, audio };
}

function nextVideoIndex(dir: string): number {
  if (!fs.existsSync(dir)) return 1;
  let max = 0;
  for (const name of fs.readdirSync(dir)) {
    const match = /^video-(\d+)\.mp4$/.exec(name);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return max + 1;
}

async function renderBatch(
  spec: BatchSpec,
  serveUrl: string,
  chrome: string | null,
  audio: AudioEngine | "auto",
): Promise<string> {
  const brand = loadBrand(spec.brand);
  const branded = {
    ...brand,
    template: spec.template,
    endCard: spec.endCard ?? brand.endCard,
  };
  const compositionId = compositionForTemplate(branded.template);
  const day = pragueDay();
  const dir = brandProjectDir(brand);
  fs.mkdirSync(dir, { recursive: true });
  console.log(`project ${dir}`);
  let index = nextVideoIndex(dir);
  const captionsPath = path.join(dir, "captions.csv");

  for (const card of spec.videos) {
    const rng = makeRng(hashText(`${spec.id}:${card.hook}`));
    const variation = rollVariation(rng, { minSeconds: spec.minSeconds, maxSeconds: spec.maxSeconds });
    if (variation.seconds < spec.minSeconds || variation.seconds > spec.maxSeconds) {
      throw new Error(`${spec.id} duration ${variation.seconds}s is outside ${spec.minSeconds}–${spec.maxSeconds}`);
    }
    const ritualMode: RitualMode = card.mode ?? "confession";
    const audioSeconds = variation.durationInFrames / FPS;
    const props: FactoryProps = {
      brand: branded,
      hook: card.hook,
      tension: card.tension,
      payoff: card.payoff,
      typedText: card.typed,
      highlightPhrases: card.highlights,
      seed: variation.seed,
      durationInFrames: variation.durationInFrames,
      easing: variation.easing,
      grade: variation.grade,
      ritualMode,
      kicker: spec.kicker,
      eyebrow: spec.eyebrow,
      visual: card.visual,
    };
    const filename = `video-${padVideoIndex(index)}.mp4`;
    const finalPath = path.join(dir, filename);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "vf-"));
    const silent = path.join(tmp, "silent.mp4");
    const wav = path.join(tmp, "bed.wav");
    console.log(`\n${branded.id} ${filename} · ${compositionId} · ${audioSeconds.toFixed(2)}s · seed ${variation.seed} · ${variation.easing} · ${ritualMode}`);
    console.log(`  ${card.hook}`);
    try {
      const composition = await selectComposition({
        serveUrl,
        id: compositionId,
        inputProps: props,
        browserExecutable: chrome ?? null,
        chromiumOptions,
        chromeMode: "chrome-for-testing",
      });
      let logged = -1;
      await renderMedia({
        composition,
        serveUrl,
        codec: "h264",
        outputLocation: silent,
        inputProps: props,
        browserExecutable: chrome ?? null,
        chromiumOptions,
        chromeMode: "chrome-for-testing",
        imageFormat: "jpeg",
        jpegQuality: 88,
        x264Preset: "veryfast",
        concurrency: 2,
        overwrite: true,
        onProgress: ({ progress }) => {
          const step = Math.round(progress * 4);
          if (step !== logged) {
            logged = step;
            console.log(`  frames ${Math.round(progress * 100)}%`);
          }
        },
      });
      const engine = await synthesizeBed({
        duration: audioSeconds,
        seed: variation.seed,
        outPath: wav,
        prefer: audio,
        chrome,
        ritual: ritualMode,
      });
      await muxAudio(silent, wav, finalPath);
      const row: CaptionRow = {
        file: filename,
        caption: card.caption,
        firstComment: card.firstComment,
        hashtags: card.hashtags,
        hook: card.hook,
        tension: card.tension,
        payoff: card.payoff,
        aim: spec.aim,
        lang: spec.lang,
      };
      const video: ScheduleVideo = {
        file: filename,
        videoPath: finalPath,
        hook: card.hook,
        tension: card.tension,
        payoff: card.payoff,
        firstComment: card.firstComment,
        hashtags: card.hashtags,
        aim: spec.aim,
        lang: spec.lang,
      };
      appendCaptions(captionsPath, [row]);
      writeScheduleFiles(dir, branded, [video], day);
      const noted = videosFromCaptions(dir, brand.domain).map((item) => ({
        file: item.file,
        caption: "",
        firstComment: item.firstComment,
        hashtags: item.hashtags,
        hook: item.hook,
        tension: item.tension,
        payoff: item.payoff,
        aim: item.aim,
        lang: item.lang,
      }));
      writeProjectNotes(dir, brand, noted);
      console.log(`  wrote ${finalPath} (${engine})`);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
    index += 1;
  }
  return dir;
}

async function main(): Promise<void> {
  const args = parseBatchArgs(process.argv.slice(2));
  const specs = args.files.map((file) => loadBatch(file));
  const chrome = findChrome();
  console.log(chrome ? `Chrome: ${chrome}` : "Chrome: not found, Remotion will use its own browser if needed");
  console.log(`Audio: ${args.audio}`);
  console.log("Bundling compositions...");
  const serveUrl = await bundle({
    entryPoint: path.join(factoryRoot, "src/index.ts"),
  });
  console.log("Bundle ready.");
  for (const spec of specs) {
    const dir = await renderBatch(spec, serveUrl, chrome, args.audio);
    console.log(`schedule ${path.join(dir, "metricool-bulk.csv")}`);
    console.log(`comments ${path.join(dir, "comments-bank.json")}`);
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.stack ?? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
});
