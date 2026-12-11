import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { synthesizeBed } from "../src/audio/bed";
import { findChrome } from "../src/audio/chrome";
import { readWavDuration } from "../src/audio/wav";
import { loadBrand } from "../src/brand/load";
import { csvEscape, toCsv } from "../src/captions";
import { parseArgs } from "../src/cli";
import { buildCadence } from "../src/motion/cadence";
import { BURNORWISH_EN } from "../src/hooks/bank-burnorwish";
import { VIALONGEVITA_EN } from "../src/hooks/bank-vialongevita";
import { resolveOfflineHooks } from "../src/hooks/select";
import { EditorialRevealTemplate } from "../src/templates/EditorialRevealTemplate";
import { EditorialShockTemplate } from "../src/templates/EditorialShockTemplate";
import { compositionForTemplate } from "../src/templates/registry";
import { unitAt } from "../src/prng";
import { makeRng, rollDurationSeconds } from "../src/variation";

function includesPhrase(card: { hook: string; tension: string; payoff: string }, phrase: string): boolean {
  const haystack = `${card.hook} ${card.tension} ${card.payoff}`.toLowerCase();
  return haystack.includes(phrase.toLowerCase());
}

const burn = loadBrand("burnorwish");
const vita = loadBrand("vialongevita");

assert.equal(burn.domain, "burnorwish.com");
assert.equal(burn.colors.bg, "#070709");
assert.equal(burn.colors.ember, "#EF4444");
assert.equal(burn.colors.gold, "#F59E0B");
assert.equal(burn.template, "ritual-split");
assert.equal(burn.endCard, "0 Bytes Saved • 1 Tree Planted • burnorwish.com");
assert.equal(burn.fonts.display, "Inter");

assert.equal(vita.domain, "vialongevita.com");
assert.equal(vita.template, "editorial-reveal");
assert.equal(vita.endCard, "Read the full protocol at vialongevita.com");
assert.ok(vita.colors.bg);
assert.ok(vita.colors.emerald);
assert.ok(vita.colors.slate);
assert.equal(vita.fonts.display, "Fraunces");

assert.equal(compositionForTemplate("ritual-split"), "RitualSplit");
assert.equal(compositionForTemplate("editorial-shock"), "EditorialShock");
assert.equal(compositionForTemplate("editorial-reveal"), "EditorialReveal");
assert.equal(compositionForTemplate("story-hook"), "StoryHook");
assert.equal(EditorialRevealTemplate, EditorialShockTemplate);

assert.ok(BURNORWISH_EN.length >= 30, `burnorwish hooks ${BURNORWISH_EN.length}`);
assert.ok(VIALONGEVITA_EN.length >= 30, `vialongevita hooks ${VIALONGEVITA_EN.length}`);
for (const card of [...BURNORWISH_EN, ...VIALONGEVITA_EN]) {
  assert.ok(card.typed.length <= 110, card.typed);
  for (const phrase of card.highlights) assert.ok(includesPhrase(card, phrase), `${phrase} missing in: ${card.hook}`);
}
assert.equal(resolveOfflineHooks(burn, "en").hooks.length, BURNORWISH_EN.length);
assert.equal(resolveOfflineHooks(vita, "cs").source, "offline:en-fallback");

let min = 99;
let max = 0;
for (let seed = 1; seed <= 200; seed += 1) {
  const seconds = rollDurationSeconds(makeRng(seed));
  assert.ok(seconds >= 12 && seconds <= 15, String(seconds));
  min = Math.min(min, seconds);
  max = Math.max(max, seconds);
}
assert.ok(min < 12.4, `duration floor too high: ${min}`);
assert.ok(max > 14.6, `duration ceiling too low: ${max}`);
assert.notEqual(unitAt(1, 4).toFixed(5), unitAt(2, 4).toFixed(5));

const sample = "a.a.a.a.a.a.a.a.";
const cadence = buildCadence(sample, 11, 400);
assert.equal(cadence.length, sample.length);
let letterGap = 0;
let punctGap = 0;
let letters = 0;
let punct = 0;
for (let index = 1; index < sample.length; index += 1) {
  const gap = (cadence[index] ?? 0) - (cadence[index - 1] ?? 0);
  assert.ok(gap >= 0);
  if (sample[index] === ".") {
    punctGap += gap;
    punct += 1;
  } else {
    letterGap += gap;
    letters += 1;
  }
}
assert.ok(punctGap / punct > letterGap / letters, `punctuation cadence ${punctGap / punct} vs ${letterGap / letters}`);

const csv = toCsv([{ file: "video-01.mp4", caption: 'He said "burn"', firstComment: "line\n2", hashtags: ["#a", "#b"] }]);
assert.ok(csv.startsWith("file,caption,first_comment,hashtags\n"));
assert.ok(csv.includes('"He said ""burn"""'));
assert.equal(csvEscape("plain"), "plain");

const parsed = parseArgs(["--brand=burnorwish", "--count=7", "--lang=en"]);
assert.equal(parsed.brand, "burnorwish");
assert.equal(parsed.count, 7);
assert.equal(parsed.lang, "en");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "vf-check-"));
const pcmPath = path.join(tmp, "pcm.wav");
const pcmEngine = await synthesizeBed({ duration: 1.2, seed: 99, outPath: pcmPath, prefer: "pcm", chrome: null });
assert.equal(pcmEngine, "pcm");
const pcmDuration = readWavDuration(fs.readFileSync(pcmPath));
assert.ok(pcmDuration && pcmDuration > 1 && pcmDuration < 1.4, String(pcmDuration));

try {
  const lavfiPath = path.join(tmp, "lavfi.wav");
  const lavfiEngine = await synthesizeBed({ duration: 1.2, seed: 42, outPath: lavfiPath, prefer: "lavfi", chrome: null });
  assert.equal(lavfiEngine, "lavfi");
  const lavfiDuration = readWavDuration(fs.readFileSync(lavfiPath));
  assert.ok(lavfiDuration && lavfiDuration > 1, String(lavfiDuration));
  console.log(`lavfi bed ${lavfiDuration?.toFixed(2)}s`);
} catch (error) {
  const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
  if (code === "ENOENT") {
    console.warn("ffmpeg not available, lavfi skipped");
  } else {
    throw error;
  }
}

const chrome = findChrome();
if (chrome) {
  const webPath = path.join(tmp, "web.wav");
  const webEngine = await synthesizeBed({ duration: 1.2, seed: 7, outPath: webPath, prefer: "webaudio", chrome });
  assert.equal(webEngine, "webaudio");
  const webDuration = readWavDuration(fs.readFileSync(webPath));
  assert.ok(webDuration && webDuration > 1, String(webDuration));
  console.log(`webaudio bed ${webDuration?.toFixed(2)}s via ${chrome}`);
} else {
  console.warn("Chrome not found; Web Audio check skipped");
}

fs.rmSync(tmp, { recursive: true, force: true });
console.log("video-factory checks passed");
