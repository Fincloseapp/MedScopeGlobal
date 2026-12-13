import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomInt } from "node:crypto";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { synthesizeBed } from "../src/audio/bed";
import { findChrome } from "../src/audio/chrome";
import { muxAudio } from "../src/audio/mux";
import { findBatchFor } from "../src/batches/load";
import { factoryRoot, loadAllBrands, loadBrand } from "../src/brand/load";
import { appendCaptions, type CaptionRow } from "../src/captions";
import { brandProjectDir } from "../src/project/desktop";
import { writeProjectNotes } from "../src/project/notes";
import { writeScheduleFiles, type ScheduleVideo } from "../src/schedule/write";
import { helpText, parseArgs } from "../src/cli";
import { videosFromCaptions } from "./export-schedule";
import { FPS, padVideoIndex, pragueDay } from "../src/format";
import { maybeAiHooks } from "../src/hooks/ai";
import { pickHooks, resolveOfflineHooks } from "../src/hooks/select";
import { compositionForTemplate } from "../src/templates/registry";
import type { FactoryProps, RitualMode } from "../src/types";
import { rollMode, rollVariation } from "../src/variation";

const chromiumOptions = {
  gl: "swiftshader" as const,
  enableMultiProcessOnLinux: true,
};

function footageClips(brandId: string): string[] {
  const dir = path.join(factoryRoot, "public", "assets", "real-footage", brandId);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => name.toLowerCase().endsWith(".mp4"))
    .sort();
}

function sourceStartFrame(file: string, reelFrames: number, rng: () => number): { start: number; zoomOut: boolean } {
  let seconds = 0;
  let fps = FPS;
  try {
    const raw = execFileSync(
      "ffprobe",
      ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=avg_frame_rate,duration", "-of", "json", file],
      { encoding: "utf8" },
    );
    const stream = (JSON.parse(raw) as { streams?: Array<{ avg_frame_rate?: string; duration?: string }> }).streams?.[0];
    const [num, den] = String(stream?.avg_frame_rate ?? "30/1").split("/").map(Number);
    if (num && den) fps = num / den;
    seconds = Number(stream?.duration ?? 0);
  } catch {
    seconds = 0;
  }
  const reelSeconds = reelFrames / FPS;
  const room = Math.max(0, seconds - reelSeconds - 0.25);
  const offsetSeconds = room > 0 ? rng() * room : 0;
  return { start: Math.max(0, Math.floor(offsetSeconds * fps)), zoomOut: rng() < 0.5 };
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

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args.brand) {
    console.log(helpText());
    if (!args.brand && !args.help) process.exitCode = 1;
    return;
  }

  const brands = args.brand === "all" ? loadAllBrands() : [loadBrand(args.brand)];
  const chrome = findChrome();
  console.log(chrome ? `Chrome: ${chrome}` : "Chrome: not found, Remotion will use its own browser if needed");
  console.log("Bundling compositions...");
  const serveUrl = await bundle({
    entryPoint: path.join(factoryRoot, "src/index.ts"),
  });
  console.log("Bundle ready.");

  for (const brand of brands) {
    const offline = resolveOfflineHooks(brand, args.lang);
    const scripted = offline.source.endsWith("-fallback") ? findBatchFor(brand.id, args.lang) : null;
    const branded = scripted
      ? { ...brand, template: scripted.template, endCard: scripted.endCard ?? brand.endCard }
      : brand;
    const compositionId = compositionForTemplate(branded.template);
    if (scripted) {
      console.log(`${brand.id}: no ${args.lang} bank, using batch ${scripted.id}`);
    } else if (offline.hooks.length < 30 && offline.source !== "generic") {
      console.warn(`${brand.id}: offline bank has ${offline.hooks.length} hooks via ${offline.source}`);
    }
    if (!scripted && offline.source === "generic") {
      console.warn(`${brand.id}: no 30-hook bank for ${args.lang}. Using generic lines. Add hooks to the JSON or src/hooks.`);
    } else if (!scripted && offline.source.endsWith("-fallback")) {
      console.warn(`${brand.id}: no ${args.lang} bank, using ${offline.source}`);
    }
    const ai = scripted ? null : await maybeAiHooks(brand, args.lang, args.count);
    const hooks = scripted
      ? scripted.videos
      : ai && ai.length > 0
        ? (ai.length >= args.count ? ai : [...ai, ...offline.hooks])
        : offline.hooks;
    const random = () => randomInt(0, 0x7fffffff) / 0x7fffffff;
    const picked = pickHooks(hooks, args.count, random).map((card, index) => {
      if (brand.id !== "burnorwish" || scripted || args.count !== 7) return card;
      return { ...card, mode: index < 4 ? "confession" as const : "wish" as const };
    });
    const day = pragueDay();
    const dir = path.join(brandProjectDir(brand), "AKTUALNI-DAVKA");
    fs.mkdirSync(dir, { recursive: true });
    console.log(`project ${dir}`);
    const clips = footageClips(brand.id);
    if (clips.length === 0) {
      throw new Error(`No real footage for ${brand.id}. Run npm run fetch-footage. Refusing to render a drawn placeholder.`);
    }
    let index = nextVideoIndex(dir);
    let clipCursor = 0;
    const captionsPath = path.join(dir, "captions.csv");
    const scheduled: ScheduleVideo[] = [];

    for (const card of picked) {
      const variation = rollVariation(
        random,
        scripted ? { minSeconds: scripted.minSeconds, maxSeconds: scripted.maxSeconds } : undefined,
      );
      const ritualMode: RitualMode = card.mode ?? rollMode(random);
      const audioSeconds = variation.durationInFrames / FPS;
      const clipName = clips[clipCursor % clips.length] ?? clips[0];
      clipCursor += 1;
      if (!clipName) throw new Error(`No real footage for ${brand.id}`);
      const clipPath = path.join(factoryRoot, "public", "assets", "real-footage", brand.id, clipName);
      const footage = sourceStartFrame(clipPath, variation.durationInFrames, random);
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
        kicker: scripted?.kicker,
        eyebrow: scripted?.eyebrow,
        visual: card.visual,
        footageSrc: `assets/real-footage/${brand.id}/${clipName}`,
        footageStart: footage.start,
        zoomOut: footage.zoomOut,
      };
      const filename = `video-${padVideoIndex(index)}.mp4`;
      const finalPath = path.join(dir, filename);
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "vf-"));
      const silent = path.join(tmp, "silent.mp4");
      const wav = path.join(tmp, "bed.wav");
      console.log(`\n${brand.id} ${filename} · ${compositionId} · ${audioSeconds.toFixed(2)}s · seed ${variation.seed} · ${variation.easing} · ${ritualMode}`);
      console.log(`  clip ${clipName} start ${footage.start} zoom ${footage.zoomOut ? "out" : "in"}`);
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
          concurrency: 1,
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
          prefer: args.audio,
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
          aim: scripted?.aim,
          lang: scripted?.lang ?? args.lang,
        };
        const video: ScheduleVideo = {
          file: filename,
          videoPath: finalPath,
          hook: card.hook,
          tension: card.tension,
          payoff: card.payoff,
          firstComment: card.firstComment,
          hashtags: card.hashtags,
          aim: scripted?.aim,
          lang: scripted?.lang ?? args.lang,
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
        scheduled.push(video);
        console.log(`  wrote ${finalPath} (${engine})`);
      } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
      }
      index += 1;
    }
    if (scheduled.length > 0) {
      console.log(`captions ${captionsPath}`);
      console.log(`schedule ${path.join(dir, "metricool-bulk.csv")}`);
      console.log(`schedule ${path.join(dir, "make-payload.json")}`);
      console.log(`comments ${path.join(dir, "comments-bank.json")}`);
    }
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.stack ?? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
});
