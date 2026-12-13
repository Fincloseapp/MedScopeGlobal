import fs from "node:fs";
import path from "node:path";
import { factoryRoot } from "../brand/load";
import { markPhrases } from "../motion/mark";
import type { CommentAim, HookCard, RitualMode } from "../types";

export type BatchVideo = HookCard & { mode?: RitualMode };

export type BatchSpec = {
  id: string;
  brand: string;
  lang: string;
  template: string;
  aim: CommentAim;
  endCard?: string;
  eyebrow?: string;
  kicker?: string;
  minSeconds: number;
  maxSeconds: number;
  videos: BatchVideo[];
};

const REQUIRED = ["hook", "tension", "payoff", "typed", "caption", "firstComment"] as const;

export function loadBatch(file: string): BatchSpec {
  const full = path.isAbsolute(file) ? file : path.join(factoryRoot, file);
  const parsed: unknown = JSON.parse(fs.readFileSync(full, "utf8"));
  if (!parsed || typeof parsed !== "object") throw new Error(`Batch ${file} is not an object`);
  const batch = parsed as BatchSpec;
  if (!batch.brand || !batch.template || !Array.isArray(batch.videos) || batch.videos.length === 0) {
    throw new Error(`Batch ${file} is missing brand, template, or videos`);
  }
  const aim = typeof batch.aim === "string" ? batch.aim.trim().toLowerCase() : "";
  if (aim !== "checkout" && aim !== "magazine") {
    throw new Error(`Batch ${file} aim must be checkout or magazine`);
  }
  const lang = typeof batch.lang === "string" ? batch.lang.trim().toLowerCase() : "";
  if (!/^[a-z]{2}(?:-[a-z0-9]{1,8})?$/.test(lang)) {
    throw new Error(`Batch ${file} lang must be a language code`);
  }
  if (!(batch.minSeconds >= 12) || !(batch.maxSeconds <= 15) || batch.minSeconds > batch.maxSeconds) {
    throw new Error(`Batch ${file} duration range must sit inside 12–15 seconds`);
  }
  for (const video of batch.videos) {
    for (const key of REQUIRED) {
      if (typeof video[key] !== "string" || video[key].trim().length === 0) {
        throw new Error(`Batch ${file} video is missing ${key}`);
      }
    }
    if (video.typed.length > 110) throw new Error(`Typed line is over 110 characters in ${file}: ${video.hook}`);
    if (!Array.isArray(video.hashtags) || video.hashtags.some((tag) => typeof tag !== "string")) {
      throw new Error(`Batch ${file} video is missing hashtags: ${video.hook}`);
    }
    if (!Array.isArray(video.highlights) || video.highlights.length === 0) {
      throw new Error(`Batch ${file} video is missing highlights: ${video.hook}`);
    }
    const marked = markPhrases(video.hook, video.highlights).some((token) => token.marked);
    if (!marked) throw new Error(`Highlight missed the hook in ${file}: ${video.hook}`);
    if (batch.template === "ritual-split" && video.mode !== "confession" && video.mode !== "wish") {
      throw new Error(`Ritual batch video needs confession or wish: ${video.hook}`);
    }
  }
  return { ...batch, aim, lang };
}

export function findBatchFor(brandId: string, lang: string): BatchSpec | null {
  const dir = path.join(factoryRoot, "batches");
  if (!fs.existsSync(dir)) return null;
  const wanted = lang.trim().toLowerCase();
  for (const name of fs.readdirSync(dir).sort()) {
    if (!name.endsWith(".json")) continue;
    try {
      const batch = loadBatch(path.join(dir, name));
      if (batch.brand === brandId && batch.lang === wanted) return batch;
    } catch {
      continue;
    }
  }
  return null;
}
