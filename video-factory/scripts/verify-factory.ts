import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { synthesizeBed } from "../src/audio/bed";
import { pcmWhooshTimes } from "../src/audio/pcm";
import { findChrome } from "../src/audio/chrome";
import { readWavDuration } from "../src/audio/wav";
import { findBatchFor, loadBatch } from "../src/batches/load";
import { kineticSubtitle } from "../src/footage/subtitle";
import { brandFolderName, brandProjectDir, userDesktopDir } from "../src/project/desktop";
import { formatOverview, formatVideoNotes } from "../src/project/notes";
import { factoryRoot, loadBrand } from "../src/brand/load";
import { appendCaptions, csvEscape, parseCsv, toCsv } from "../src/captions";
import { videosFromCaptions } from "./export-schedule";
import { classifyComment } from "../src/comments/categories";
import { createCommentCloserServer } from "../src/comments/http";
import { respondToComment } from "../src/comments/respond";
import { fitReply, offlineReply, templateCount } from "../src/comments/templates";
import { parseArgs } from "../src/cli";
import { containsLink, curiositySeedComment, platformCaptions, stripLinks } from "../src/schedule/copy";
import { publishSlot } from "../src/schedule/time";
import { writeScheduleFiles } from "../src/schedule/write";
import { buildCadence } from "../src/motion/cadence";
import { markPhrases } from "../src/motion/mark";
import { BURNORWISH_EN } from "../src/hooks/bank-burnorwish";
import { VIALONGEVITA_EN } from "../src/hooks/bank-vialongevita";
import { resolveOfflineHooks } from "../src/hooks/select";
import { EditorialRevealTemplate } from "../src/templates/EditorialRevealTemplate";
import { EditorialShockTemplate } from "../src/templates/EditorialShockTemplate";
import { compositionForTemplate } from "../src/templates/registry";
import { unitAt } from "../src/prng";
import { makeRng, rollDurationSeconds, rollVariation } from "../src/variation";
import { batchLayout, keysFromList } from "../src/autopilot/desk";
import { handleAutopilotRequest, tokensMatch } from "../src/autopilot/handler";
import { BASE_LOOPS, VITA_LOOPS, loopObjectKey, pragueStamp } from "../src/autopilot/loops";
import { MemoryVideosBucket, publishTick } from "../src/autopilot/publish";

function includesPhrase(card: { hook: string; tension: string; payoff: string }, phrase: string): boolean {
  const haystack = `${card.hook} ${card.tension} ${card.payoff}`.toLowerCase();
  return haystack.includes(phrase.toLowerCase());
}

const burn = loadBrand("burnorwish");
const vita = loadBrand("vialongevita");

assert.equal(brandFolderName(burn.name), "BurnOrWish");
assert.equal(brandFolderName(vita.name), "ViaLongeVita");
assert.equal(brandFolderName("hello world"), "HelloWorld");
assert.equal(
  brandProjectDir(burn, "/home/example"),
  path.join("/home/example", "Desktop", "Synaptica-Tovarna-Videa", "BurnOrWish"),
);
const subtitle = kineticSubtitle("The text you reread is the one to burn.", ["reread"]);
assert.ok(subtitle.line.split(/\s+/).length >= 5 && subtitle.line.split(/\s+/).length <= 7, subtitle.line);
assert.deepEqual(subtitle.highlights, ["reread"]);
const czechLine = kineticSubtitle("Jeden dřep denně ještě není dlouhověkost.", ["dřep"]);
assert.equal(czechLine.line.split(/\s+/).length, 6);
assert.deepEqual(czechLine.highlights, ["dřep"]);
if (process.platform === "win32" && process.env.OneDrive) {
  const oneDriveDesktop = path.join(process.env.OneDrive, "Desktop");
  if (fs.existsSync(oneDriveDesktop)) assert.equal(userDesktopDir(), oneDriveDesktop);
}
const czechBatch = findBatchFor("vialongevita", "cs");
assert.equal(czechBatch?.videos.length, 8);
assert.ok(czechBatch?.videos.some((video) => video.hook.includes("dřep")));
assert.equal(findBatchFor("burnorwish", "cs"), null);
const note = formatVideoNotes({
  hook: "Burn the secret. That is the release.",
  tension: "A secret release is not a caption.",
  payoff: "Hold.",
  hashtags: ["#burnorwish", "#ritual"],
  firstComment: "Curious what a secret release feels like when nothing is saved. The ritual checkout is the quiet next step.",
  domain: "burnorwish.com",
  lang: "en",
});
assert.match(note, /^Caption\nBurn the secret\. That is the release\.\n\nHashtags\n#burnorwish #ritual\n\nPinned first comment\n/);
assert.ok(note.includes("The rest is pinned for a reason: burnorwish.com"));
assert.ok(formatOverview(burn, [{ file: "video-01.mp4", text: note }]).startsWith("Burn or Wish\nburnorwish.com\n"));
assert.equal(burn.domain, "burnorwish.com");
assert.equal(burn.colors.bg, "#070709");
assert.equal(burn.colors.ember, "#EF4444");
assert.equal(burn.colors.gold, "#F59E0B");
assert.equal(burn.template, "ritual-split");
assert.equal(burn.endCard, "0 Bytes Saved • 1 Tree Planted • burnorwish.com");
assert.equal(burn.fonts.display, "Inter");

assert.equal(vita.domain, "vialongevita.com");
assert.equal(vita.template, "editorial-reveal");
assert.equal(vita.endCard, "Celý protokol a návod najdeš na vialongevita.com →");
assert.deepEqual(vita.visuals, [
  "exercise-squat-longevity",
  "vagus-breath-nerve",
  "circadian-brain-scan",
  "vascular-flow-pulse",
]);
assert.equal(vita.colors.bg, "#050A09");
assert.equal(vita.colors.emerald, "#10B981");
assert.equal(vita.colors.gold, "#F59E0B");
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
  const spoken = `${card.hook} ${card.tension} ${card.payoff}`;
  for (const phrase of card.highlights) {
    assert.ok(includesPhrase(card, phrase), `${phrase} missing in: ${card.hook}`);
    const marked = markPhrases(spoken, [phrase]).some((token) => token.marked);
    assert.ok(marked, `${phrase} is not a highlighted word in: ${spoken}`);
  }
  for (const field of [card.hook, card.tension, card.payoff, card.typed, card.firstComment]) {
    assert.equal(stripLinks(field), field, field);
  }
}
assert.equal(resolveOfflineHooks(burn, "en").hooks.length, BURNORWISH_EN.length);
assert.equal(resolveOfflineHooks(vita, "cs").source, "offline:en-fallback");

for (let seed = 1; seed <= 200; seed += 1) {
  assert.equal(rollDurationSeconds(makeRng(seed)), 14);
}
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
assert.ok(csv.startsWith("file,caption,first_comment,hashtags,hook,tension,payoff,aim,lang\n"));
assert.ok(csv.includes('"He said ""burn"""'));
assert.equal(csvEscape("plain"), "plain");
const quoted = parseCsv(csv);
assert.equal(quoted[1]?.[1], 'He said "burn"');
assert.equal(quoted[1]?.[2], "line\n2");

const parsed = parseArgs(["--brand=burnorwish", "--count=7", "--lang=en"]);
assert.equal(parsed.brand, "burnorwish");
assert.equal(parsed.count, 7);
assert.equal(parsed.lang, "en");
assert.throws(() => parseArgs(["--brand=burnorwish", "--count=0"]), /1 to 50/);
assert.throws(() => parseArgs(["--brand=burnorwish", "--count=1.9"]), /1 to 50/);
assert.equal(parseArgs(["--brand=ALL", "--count=1"]).brand, "all");
assert.equal(loadBrand("Burnorwish").id, "burnorwish");
assert.throws(() => loadBrand("../package"), /Unknown brand/);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "vf-check-"));
const captionFile = path.join(tmp, "captions.csv");
appendCaptions(captionFile, [{ file: "video-01.mp4", caption: "first, take", firstComment: "a", hashtags: ["#a"] }]);
appendCaptions(captionFile, [
  { file: "video-01.mp4", caption: 'He said "burn", stay', firstComment: "line\n2", hashtags: ["#a", "#b"] },
  { file: "video-02.mp4", caption: "Second", firstComment: "c", hashtags: ["#c"] },
]);
const rewritten = parseCsv(fs.readFileSync(captionFile, "utf8"));
assert.equal(rewritten.length, 3);
assert.equal(rewritten[1]?.[1], 'He said "burn", stay');
assert.equal(rewritten[1]?.[2], "line\n2");
assert.equal(rewritten[2]?.[0], "video-02.mp4");
const bomFile = path.join(tmp, "bom.csv");
fs.writeFileSync(bomFile, "\uFEFFfile,caption,first_comment,hashtags\nvideo-01.mp4,Keep me,hi,#a\n");
appendCaptions(bomFile, [{ file: "video-02.mp4", caption: "New", firstComment: "n", hashtags: ["#b"] }]);
const bomRows = parseCsv(fs.readFileSync(bomFile, "utf8"));
assert.equal(bomRows[1]?.[0], "video-01.mp4");
assert.equal(bomRows[1]?.[1], "Keep me");
assert.equal(bomRows[2]?.[0], "video-02.mp4");
const caseFile = path.join(tmp, "case.csv");
fs.writeFileSync(caseFile, "File,Caption,First_Comment,Hashtags\nvideo-01.mp4,Keep me,hi,#a\n");
appendCaptions(caseFile, [{ file: "video-02.mp4", caption: "New", firstComment: "n", hashtags: ["#b"] }]);
const caseRows = parseCsv(fs.readFileSync(caseFile, "utf8"));
assert.equal(caseRows[1]?.[0], "video-01.mp4");
assert.equal(caseRows[1]?.[1], "Keep me");
assert.equal(caseRows[2]?.[0], "video-02.mp4");
const junkFile = path.join(tmp, "junk.csv");
fs.writeFileSync(junkFile, "hello\nworld\n");
assert.throws(() => appendCaptions(junkFile, [{ file: "video-02.mp4", caption: "New", firstComment: "n", hashtags: ["#b"] }]), /file or caption/);
assert.equal(fs.readFileSync(junkFile, "utf8"), "hello\nworld\n");
const card = BURNORWISH_EN[0];
if (!card) throw new Error("burnorwish bank is empty");
const roundDir = path.join(tmp, "round");
fs.mkdirSync(roundDir);
appendCaptions(path.join(roundDir, "captions.csv"), [{
  file: "video-01.mp4",
  caption: card.caption,
  firstComment: card.firstComment,
  hashtags: card.hashtags,
  hook: card.hook,
  tension: card.tension,
  payoff: card.payoff,
}]);
const [roundVideo] = videosFromCaptions(roundDir, burn.domain);
if (!roundVideo) throw new Error("export did not read the caption row");
const fromCard = platformCaptions({
  hook: card.hook,
  tension: card.tension,
  payoff: card.payoff,
  hashtags: card.hashtags,
  firstComment: card.firstComment,
  domain: burn.domain,
});
const fromExport = platformCaptions({
  hook: roundVideo.hook,
  tension: roundVideo.tension,
  payoff: roundVideo.payoff,
  hashtags: roundVideo.hashtags,
  firstComment: roundVideo.firstComment,
  domain: burn.domain,
});
assert.deepEqual(fromExport, fromCard);
const legacyDir = path.join(tmp, "legacy");
fs.mkdirSync(legacyDir);
fs.writeFileSync(
  path.join(legacyDir, "captions.csv"),
  "file,caption,first_comment,hashtags\nvideo-01.mp4,Hello burnorwish.com,Question?,#a\n",
);
const [legacyVideo] = videosFromCaptions(legacyDir, burn.domain);
assert.equal(legacyVideo?.hook, "Hello");
assert.equal(legacyVideo?.tension, "");
assert.equal(legacyVideo?.payoff, "");
assert.equal(legacyVideo?.aim, undefined);
assert.equal(legacyVideo?.lang, undefined);
const aimedDir = path.join(tmp, "aimed");
fs.mkdirSync(aimedDir);
const aimedCsv = path.join(aimedDir, "captions.csv");
appendCaptions(aimedCsv, [{
  file: "video-01.mp4",
  caption: "7 hodin spánku a tma místo melatoninu.",
  firstComment: "Chcete celé čtení?",
  hashtags: ["#vialongevita"],
  hook: "7 hodin spánku a tma místo melatoninu.",
  tension: "Rytmus a tma dřív než další lahvička.",
  payoff: "Není to pokyn vysadit melatonin. Je to čtení.",
  aim: "magazine",
  lang: "cs",
}]);
appendCaptions(aimedCsv, [{
  file: "video-02.mp4",
  caption: "Burn the secret. That is the release.",
  firstComment: "Curious what a secret release feels like. The ritual checkout is the quiet next step.",
  hashtags: ["#burnorwish"],
  hook: "Burn the secret. That is the release.",
  tension: "A secret release is not a caption.",
  payoff: "Hold. Release. Leave the archive.",
  aim: "checkout",
  lang: "en",
}]);
const aimedVideos = videosFromCaptions(aimedDir, vita.domain);
assert.equal(aimedVideos[0]?.aim, "magazine");
assert.equal(aimedVideos[0]?.lang, "cs");
assert.equal(aimedVideos[1]?.aim, "checkout");
const aimedPayload = writeScheduleFiles(aimedDir, vita, aimedVideos, "2026-12-12", { replace: true });
assert.ok(aimedPayload.posts[0]?.curiositySeedComment.includes("25 Kč"));
assert.ok(aimedPayload.posts[0]?.curiositySeedComment.startsWith("Chcete celé čtení?"));
assert.equal(aimedPayload.posts[0]?.threads[0]?.label, "Zvědavá pochybnost");
assert.match(aimedPayload.posts[1]?.curiositySeedComment ?? "", /checkout/i);
assert.match(aimedPayload.posts[1]?.threads[2]?.comments.map((comment) => comment.text).join(" ") ?? "", /ritual checkout/i);
const looseBatch = path.join(tmp, "loose-batch.json");
fs.writeFileSync(looseBatch, JSON.stringify({
  id: "loose",
  brand: "vialongevita",
  lang: "CS",
  template: "editorial-shock",
  aim: "Magazine",
  minSeconds: 12,
  maxSeconds: 14,
  videos: [{
    hook: "GLP-1 a odměna v mozku.",
    tension: "Bez dávky.",
    payoff: "Čtení.",
    typed: "Bez dávky.",
    highlights: ["odměna"],
    caption: "GLP-1 a odměna v mozku.",
    firstComment: "Zajímá vás odměna?",
    hashtags: ["#vialongevita"],
  }],
}));
const loose = loadBatch(looseBatch);
assert.equal(loose.aim, "magazine");
assert.equal(loose.lang, "cs");
const bareBatch = path.join(tmp, "bare-batch.json");
fs.writeFileSync(bareBatch, JSON.stringify({
  id: "bare",
  brand: "burnorwish",
  lang: "en",
  template: "ritual-split",
  aim: "checkout",
  minSeconds: 12,
  maxSeconds: 14,
  videos: [{
    mode: "confession",
    hook: "Burn the secret. That is the release.",
    tension: "A secret release is not a caption.",
    payoff: "Hold.",
    typed: "I release this secret.",
    highlights: ["secret"],
    caption: "Burn the secret.",
    firstComment: "Curious.",
  }],
}));
assert.throws(() => loadBatch(bareBatch), /hashtags/);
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

const expectedSlots = [
  "2026-12-11 14:00",
  "2026-12-11 19:00",
  "2026-12-12 01:00",
  "2026-12-12 14:00",
  "2026-12-12 19:00",
  "2026-12-13 01:00",
  "2026-12-13 14:00",
];
const winter = expectedSlots.map((_, index) => publishSlot("2026-12-11", index));
assert.deepEqual(winter.map((slot) => `${slot.date} ${slot.time}`), expectedSlots);
assert.ok(winter[0]?.publishAt.endsWith("+01:00"), winter[0]?.publishAt);
assert.ok(winter[2]?.publishAt.endsWith("+01:00"), winter[2]?.publishAt);
const summer = publishSlot("2026-07-11", 0);
assert.equal(summer.time, "14:00");
assert.ok(summer.publishAt.endsWith("+02:00"), summer.publishAt);
assert.equal(publishSlot("2024-02-29", 2).publishAt, "2024-03-01T01:00:00+01:00");
assert.throws(() => publishSlot("2026-02-30", 0), /real YYYY-MM-DD/);
assert.throws(() => publishSlot("2026-02-29", 0), /real YYYY-MM-DD/);
for (let seed = 1; seed <= 20; seed += 1) {
  const whooshes = pcmWhooshTimes(13, seed);
  assert.equal(whooshes.length, 4);
  assert.ok(whooshes[0]! > 0.8 && whooshes[0]! < 2, whooshes.join(","));
  assert.ok(whooshes[3]! > 9 && whooshes[3]! < 13, whooshes.join(","));
  for (let index = 1; index < whooshes.length; index += 1) {
    assert.ok(whooshes[index]! > whooshes[index - 1]!, whooshes.join(","));
  }
}

assert.ok(templateCount() >= 40, `templates ${templateCount()}`);
const classified = [
  ["this is a scam", "Skeptic"],
  ["I am heartbroken and crying", "In Pain / Heartbroken"],
  ["how do I get rich", "Seeking Wealth/Success"],
  ["where is the link", "Asking for Link"],
  ["link to get rich", "Asking for Link"],
] as const;
for (const [text, category] of classified) {
  assert.equal(classifyComment(text), category, text);
  const reply = await respondToComment("burnorwish", text, { offline: true });
  assert.equal(reply.category, category);
  assert.equal(reply.source, "offline");
  assert.ok(reply.characters <= 220 && reply.reply.length <= 220, reply.reply);
  assert.ok(reply.reply.includes("burnorwish.com"), reply.reply);
}
for (const brand of [burn, vita]) {
  for (const category of ["Skeptic", "In Pain / Heartbroken", "Seeking Wealth/Success", "Asking for Link"] as const) {
    for (let index = 0; index < 12; index += 1) {
      const reply = offlineReply(category, `${category} ${index} ${brand.id}`, brand.domain);
      assert.ok(reply.length <= 220, reply);
      assert.ok(reply.includes(brand.domain), reply);
    }
  }
}

const schedDir = path.join(tmp, "sched");
const batch = expectedSlots.map((_, index) => ({
  file: `video-${String(index + 1).padStart(2, "0")}.mp4`,
  videoPath: `/videos/burnorwish/video-${String(index + 1).padStart(2, "0")}.mp4`,
  hook: "A quiet ritual https://evil.example/x burnorwish.com",
  tension: "The part the caption cannot hold www.spam.net",
  payoff: "Leave the proof off the video.",
  firstComment: "The rest is not in the caption https://burnorwish.com/go",
  hashtags: ["#ritual", "#tree"],
}));
writeScheduleFiles(schedDir, burn, batch.slice(0, 1), "2026-12-11");
const merged = writeScheduleFiles(schedDir, burn, batch.slice(1), "2026-12-11");
assert.equal(merged.posts.length, 7);
assert.deepEqual(merged.posts.map((post) => `${post.date} ${post.time}`), expectedSlots);
assert.equal(merged.posts[0]?.videoPath, batch[0]?.videoPath);
for (const post of merged.posts) {
  for (const caption of Object.values(post.captions)) {
    assert.equal(containsLink(caption, burn.domain), false, caption);
  }
  assert.ok(post.curiositySeedComment.includes("burnorwish.com"), post.curiositySeedComment);
  assert.equal(containsLink(post.curiositySeedComment.replaceAll("burnorwish.com", "")), false);
  assert.equal(post.threads.length, 3);
  assert.deepEqual(
    post.threads.map((thread) => thread.label),
    ["Skeptical convert", "Emotional breakthrough", "Brand official reply"],
  );
  assert.ok(post.threads[2]?.comments.some((comment) => comment.text.includes("Direct CTA") && comment.text.includes("burnorwish.com")));
}
const table = parseCsv(fs.readFileSync(path.join(schedDir, "metricool-bulk.csv"), "utf8"));
assert.equal(table.length, 1 + 7 * 4);
assert.deepEqual(table[0]?.slice(0, 6), ["date", "time", "timezone", "platform", "caption", "video_path"]);
const platforms = new Set(table.slice(1).map((row) => row[3]));
for (const name of ["TikTok", "IG Reels", "YT Shorts", "Pinterest"]) assert.ok(platforms.has(name), name);
const bank = JSON.parse(fs.readFileSync(path.join(schedDir, "comments-bank.json"), "utf8")) as { videos: Array<{ threads: unknown[] }> };
assert.equal(bank.videos.length, 7);
assert.ok(bank.videos.every((video) => video.threads.length === 3));

const linked = platformCaptions({
  hook: "Hello burnorwish.com",
  tension: "",
  payoff: "See https://evil.test/x and bit.ly/abc",
  hashtags: ["#ritual"],
  firstComment: "email me@burnorwish.com",
  domain: burn.domain,
});
assert.equal(linked.tiktok.includes("Watch until the end"), false);
assert.equal(linked.igReels.includes("Watch until the end"), false);
assert.equal(containsLink(linked.ytShorts, burn.domain), false, linked.ytShorts);
assert.equal(linked.pinterest.includes("bit.ly"), false);
assert.equal(linked.pinterest.includes("evil.test"), false);
const fitted = fitReply("See https://evil.test/x and bit.ly/abc before you trust it", burn.domain);
assert.ok(fitted.length <= 220, fitted);
assert.ok(fitted.includes(burn.domain), fitted);
assert.equal(containsLink(fitted.replaceAll(burn.domain, ""), burn.domain), false, fitted);

const replaceDir = path.join(tmp, "replace");
const one = batch[0];
const two = batch[1];
if (!one || !two) throw new Error("schedule fixtures missing");
writeScheduleFiles(replaceDir, burn, [one, two], "2026-12-11");
const replaced = writeScheduleFiles(replaceDir, burn, [one], "2026-12-11", { replace: true });
assert.equal(replaced.posts.length, 1);
assert.equal(replaced.posts[0]?.file, one.file);
assert.equal(replaced.posts[0]?.time, "14:00");

const slotDir = path.join(tmp, "slots");
writeScheduleFiles(slotDir, burn, [one], "2026-12-11");
writeScheduleFiles(slotDir, burn, [two], "2026-12-11");
const revised = writeScheduleFiles(slotDir, burn, [{ ...one, hook: "revised hook" }], "2026-12-11");
assert.deepEqual(
  revised.posts.map((post) => `${post.file} ${post.time}`),
  ["video-01.mp4 14:00", "video-02.mp4 19:00"],
);
assert.ok(revised.posts[0]?.captions.tiktok.includes("revised hook"), revised.posts[0]?.captions.tiktok);
assert.equal(new Set(revised.posts.map((post) => post.publishAt)).size, 2);
const badDir = path.join(tmp, "bad-json");
fs.mkdirSync(badDir);
fs.writeFileSync(path.join(badDir, "make-payload.json"), "{");
const recovered = writeScheduleFiles(badDir, burn, [one], "2026-12-11");
assert.equal(recovered.posts.length, 1);
assert.equal(recovered.posts[0]?.time, "14:00");

const savedKeys = {
  AI_API_KEY: process.env.AI_API_KEY,
  GROQ_API_KEY: process.env.GROQ_API_KEY,
  OPENAI_API_KEY: process.env.OPENAI_API_KEY,
};
delete process.env.AI_API_KEY;
delete process.env.GROQ_API_KEY;
delete process.env.OPENAI_API_KEY;
const server = createCommentCloserServer();
await new Promise<void>((resolve) => {
  server.listen(0, "127.0.0.1", () => resolve());
});
try {
  const address = server.address();
  const port = address && typeof address === "object" ? address.port : 0;
  const base = `http://127.0.0.1:${port}/api/comment-closer`;
  const posted = await fetch(base, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ brandId: "vialongevita", text: "where is the link" }),
  });
  assert.equal(posted.status, 200);
  const body = await posted.json() as { category: string; reply: string; source: string; characters: number; domain: string };
  assert.equal(body.category, "Asking for Link");
  assert.equal(body.source, "offline");
  assert.equal(body.domain, "vialongevita.com");
  assert.ok(body.reply.includes("vialongevita.com"));
  assert.ok(body.characters <= 220);
  const unknown = await fetch(base, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ brand: "missing-brand", comment: "hello" }),
  });
  assert.equal(unknown.status, 404);
  const empty = await fetch(base, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ brand: "burnorwish", comment: "   " }),
  });
  assert.equal(empty.status, 400);
} finally {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  for (const [key, value] of Object.entries(savedKeys)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

const burnBatch = loadBatch("batches/burnorwish-secret-ras.json");
const vitaBatch = loadBatch("batches/vialongevita-issue.json");
assert.equal(burnBatch.videos.length, 7);
assert.equal(vitaBatch.videos.length, 8);
assert.equal(burnBatch.template, "ritual-split");
assert.equal(vitaBatch.template, "editorial-shock");
assert.equal(compositionForTemplate(vitaBatch.template), "EditorialShock");
assert.ok(burnBatch.endCard?.includes("burnorwish.com"));
assert.ok(vitaBatch.endCard?.includes("vialongevita.com"));
assert.equal(burnBatch.videos.filter((video) => video.mode === "confession").length, 4);
assert.equal(burnBatch.videos.filter((video) => video.mode === "wish").length, 3);
for (const video of burnBatch.videos.slice(0, 4)) {
  assert.ok(includesPhrase(video, "secret"));
  assert.ok(includesPhrase(video, "release"));
}
for (const video of burnBatch.videos.slice(4)) {
  assert.ok(video.hook.includes("21-day RAS manifestation"), video.hook);
}
assert.ok(burnBatch.videos.some((video) => /no income|not an income/i.test(`${video.tension} ${video.payoff}`)));
for (const video of [...burnBatch.videos, ...vitaBatch.videos]) {
  const text = `${video.hook} ${video.tension} ${video.payoff} ${video.typed}`.toLowerCase();
  assert.equal(/\d+\s*mg|stop your meds|guaranteed income|you will earn/.test(text), false, video.hook);
}
assert.equal(vitaBatch.minSeconds, 14);
assert.equal(vitaBatch.maxSeconds, 14);
assert.equal(vitaBatch.endCard, "Celý protokol a návod najdeš na vialongevita.com →");
const vitaTags = ["#dlouhovekost", "#zdravi", "#spanek", "#cviceni", "#biohackingcz", "#vialongevita"];
const vitaVisuals = ["exercise-squat-longevity", "vagus-breath-nerve", "circadian-brain-scan", "vascular-flow-pulse"];
for (const video of vitaBatch.videos) {
  for (const beat of [video.hook, video.tension, video.payoff]) {
    const words = beat.replace(/[.]/g, "").split(/\s+/).filter(Boolean);
    assert.ok(words.length >= 6 && words.length <= 8, `${beat} (${words.length})`);
    assert.match(beat, /[áčďéěíňóřšťúůýž]/i);
  }
  assert.deepEqual(video.hashtags, vitaTags);
}
for (const visual of vitaVisuals) {
  assert.equal(vitaBatch.videos.filter((video) => video.visual === visual).length, 2, visual);
}
for (const phrase of ["dřep", "dlouhověkost", "dech", "nerv", "tmu", "světlo", "melatonin", "cévy", "průtok"]) {
  assert.ok(vitaBatch.videos.some((video) => includesPhrase(video, phrase)), phrase);
}
assert.ok(vitaBatch.videos.some((video) => video.payoff.includes("Melatonin nechte na rozhovor s lékařem")));
const batchDir = path.join(tmp, "scripted");
writeScheduleFiles(
  batchDir,
  burn,
  burnBatch.videos.map((video, index) => ({
    file: `video-0${index + 1}.mp4`,
    videoPath: `/videos/burnorwish/video-0${index + 1}.mp4`,
    hook: video.hook,
    tension: video.tension,
    payoff: video.payoff,
    firstComment: video.firstComment,
    hashtags: video.hashtags,
    aim: burnBatch.aim,
    lang: burnBatch.lang,
  })),
  "2026-12-12",
  { replace: true },
);
writeScheduleFiles(
  path.join(batchDir, "cs"),
  vita,
  vitaBatch.videos.map((video, index) => ({
    file: `video-0${index + 1}.mp4`,
    videoPath: `/videos/vialongevita/video-0${index + 1}.mp4`,
    hook: video.hook,
    tension: video.tension,
    payoff: video.payoff,
    firstComment: video.firstComment,
    hashtags: video.hashtags,
    aim: vitaBatch.aim,
    lang: vitaBatch.lang,
  })),
  "2026-12-12",
  { replace: true },
);
const burnPayload = JSON.parse(fs.readFileSync(path.join(batchDir, "make-payload.json"), "utf8")) as {
  posts: Array<{ captions: Record<string, string>; curiositySeedComment: string; threads: Array<{ comments: Array<{ text: string }> }> }>;
};
for (const post of burnPayload.posts) {
  for (const caption of Object.values(post.captions)) assert.equal(containsLink(caption, burn.domain), false, caption);
  assert.match(post.curiositySeedComment, /curio/i);
  assert.match(post.curiositySeedComment, /checkout/i);
  assert.ok(post.curiositySeedComment.includes("burnorwish.com"));
  const bankText = post.threads.flatMap((thread) => thread.comments.map((comment) => comment.text)).join("\n");
  assert.match(bankText, /[Cc]uriosity/);
  assert.match(bankText, /checkout/i);
  assert.ok(bankText.includes("burnorwish.com"));
}
const vitaPayload = JSON.parse(fs.readFileSync(path.join(batchDir, "cs", "make-payload.json"), "utf8")) as {
  posts: Array<{ captions: Record<string, string>; curiositySeedComment: string; threads: Array<{ comments: Array<{ text: string }> }> }>;
};
for (const post of vitaPayload.posts) {
  for (const caption of Object.values(post.captions)) assert.equal(containsLink(caption, vita.domain), false, caption);
  assert.ok(post.curiositySeedComment.includes("25 Kč"));
  assert.ok(post.curiositySeedComment.includes("vialongevita.com"));
  assert.ok(post.curiositySeedComment.includes("magazínu"));
  const bankText = post.threads.flatMap((thread) => thread.comments.map((comment) => comment.text)).join("\n");
  assert.ok(bankText.includes("25 Kč"));
  assert.ok(bankText.includes("vialongevita.com"));
  assert.match(bankText, /[Mm]agazín/);
}
assert.ok(fs.existsSync(path.join(batchDir, "metricool-bulk.csv")));
assert.ok(fs.existsSync(path.join(batchDir, "comments-bank.json")));
assert.ok(fs.existsSync(path.join(batchDir, "cs", "metricool-bulk.csv")));
assert.ok(fs.existsSync(path.join(batchDir, "cs", "comments-bank.json")));
const czechSeed = curiositySeedComment({
  hook: "7 hodin spánku a tma místo melatoninu.",
  tension: "Rytmus.",
  payoff: "Je to čtení.",
  hashtags: [],
  firstComment: "Chcete celé čtení?",
  domain: "vialongevita.com",
  lang: "cs",
});
assert.ok(czechSeed.startsWith("Chcete celé čtení?"));
assert.ok(czechSeed.includes("25 Kč měsíčně"));
for (let seed = 1; seed <= 40; seed += 1) {
  const rolled = rollVariation(makeRng(seed), { minSeconds: 12, maxSeconds: 14 });
  assert.ok(rolled.seconds >= 12 && rolled.seconds <= 14, String(rolled.seconds));
  assert.ok(rolled.durationInFrames >= 360 && rolled.durationInFrames <= 420);
}

fs.rmSync(tmp, { recursive: true, force: true });

const burns = BASE_LOOPS.filter((loop) => loop.mode === "burn");
const wishes = BASE_LOOPS.filter((loop) => loop.mode === "wish");
assert.equal(burns.length, 5);
assert.equal(wishes.length, 5);
assert.equal(BASE_LOOPS.length, 10);
assert.equal(VITA_LOOPS.length, 5);
assert.equal(VITA_LOOPS.every((loop) => loop.mode === "editorial"), true);
for (const loop of BASE_LOOPS) {
  assert.equal(loopObjectKey(loop.id).startsWith("base-loops/"), true);
  assert.equal(loopObjectKey(loop.id).endsWith(".mp4"), true);
}
assert.equal(pragueStamp(new Date("2026-12-12T23:30:00Z")), "2026-12-13_00-30");
assert.equal(tokensMatch("test-token", "test-token"), true);
assert.equal(tokensMatch("test-token", "test-tokem"), false);

const bucket = new MemoryVideosBucket();
await bucket.put("base-loops/burn-01.mp4", "loop");
await bucket.put("base-loops/wish-01.mp4", "loop");
const posts: string[] = [];
const fetchFn = (async (url: string, init?: RequestInit) => {
  posts.push(String(init?.body ?? ""));
  return new Response("ok", { status: 200 });
}) as typeof fetch;
const env = {
  AUTOPILOT_TOKEN: "test-token",
  AUTO_PUBLISH_WEBHOOK_URL: "https://example.test/hook",
  VIDEOS_BUCKET: bucket,
};
const when = new Date("2026-12-13T05:00:00Z");
const first = await publishTick(env, when, fetchFn);
assert.equal(first.status, 200);
const firstPayloads = first.body.payloads ?? [];
assert.deepEqual(
  firstPayloads.map((item) => item.brand),
  ["burnorwish", "vialongevita"],
);
assert.equal(firstPayloads[0]?.loopKey, "base-loops/burn-01.mp4");
assert.equal(firstPayloads[1]?.loopKey, "base-loops/vita-01.mp4");
assert.equal(firstPayloads[1]?.mode, "editorial");
assert.equal(firstPayloads.every((item) => item.textFree && item.seconds === 13), true);
assert.match(firstPayloads[0]?.batchKey ?? "", /^batches\/burnorwish\/2026-12-13_06-00\.json$/);
assert.match(firstPayloads[1]?.batchKey ?? "", /^batches\/vialongevita\/2026-12-13_06-00\.json$/);
const again = await publishTick(env, when, fetchFn);
assert.equal(again.body.already, true);
assert.equal(posts.length, 2);
const next = await publishTick(env, new Date("2026-12-13T06:00:00Z"), fetchFn);
assert.equal(next.body.payloads?.[0]?.loopKey, "base-loops/wish-01.mp4");
assert.equal(next.body.payloads?.[1]?.loopKey, "base-loops/vita-02.mp4");
assert.equal(posts.length, 4);

const health = await handleAutopilotRequest(new Request("https://autopilot.test/health"), env);
assert.equal(health.status, 200);
const denied = await handleAutopilotRequest(new Request("https://autopilot.test/trigger", { method: "POST" }), env);
assert.equal(denied.status, 401);
const triggered = await handleAutopilotRequest(
  new Request("https://autopilot.test/trigger", { method: "POST", headers: { authorization: "Bearer test-token" } }),
  env,
  when,
);
assert.equal(triggered.status, 200);

const layout = batchLayout([
  "batches/burnorwish/2026-12-13_06-00.json",
  "batches/burnorwish/2026-12-14_06-00.json",
]);
assert.deepEqual(layout.current, ["burnorwish/2026-12-14_06-00.json"]);
assert.equal(layout.archive.length, 2);
assert.deepEqual(keysFromList('{"objects":[{"key":"batches/burnorwish/2026-12-13_06-00.json"}]}'), [
  "batches/burnorwish/2026-12-13_06-00.json",
]);

const wrangler = fs.readFileSync(path.join(factoryRoot, "wrangler.jsonc"), "utf8");
assert.match(wrangler, /synaptica-video-autopilot/);
assert.match(wrangler, /VIDEOS_BUCKET/);
assert.match(wrangler, /synaptica-videos/);
assert.match(wrangler, /wrangler kv namespace create JOBS/);
assert.doesNotMatch(wrangler, /kv_namespaces/);
assert.doesNotMatch(wrangler, /00000000000000000000000000000000/);
assert.doesNotMatch(wrangler, /AUTO_PUBLISH_WEBHOOK_URL\s*[:=]\s*["']https?/);
const installer = fs.readFileSync(path.join(factoryRoot, "scripts", "install-pc-boot-sync.ps1"), "utf8");
assert.match(installer, /SynapticaVideoFactorySync/);
assert.match(installer, /sync-local\.ts/);
assert.doesNotMatch(installer, /Bearer\s+\S+/);
assert.ok(fs.existsSync(path.join(factoryRoot, "scripts", "build-loops.ts")));
assert.ok(fs.existsSync(path.join(factoryRoot, "scripts", "sync-local.ts")));
assert.equal(fs.existsSync(path.join(factoryRoot, "scripts", "render-base-loops.ts")), false);
assert.equal(fs.existsSync(path.join(factoryRoot, "scripts", "sync-from-cloud.ts")), false);

console.log("video-factory checks passed");
