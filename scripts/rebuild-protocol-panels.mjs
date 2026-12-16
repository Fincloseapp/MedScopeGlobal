/**
 * Rebuild *-panel.jpg heroes from complete phase frames (full body, padded).
 * Coach portrait uses squat-panel ← squat-3.
 *
 * Usage: node scripts/rebuild-protocol-panels.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIRS = [
  path.join(root, "cloudflare/vlv-static/public/assets/vialongevita/protocols/exercises"),
  path.join(root, "cloudflare/vlv-static/public/assets/vialongevita/protocols/exercises/female"),
];
const MIRRORS = [
  path.join(root, "public/assets/vialongevita/protocols/exercises"),
  path.join(root, "public/assets/vialongevita/protocols/exercises/female"),
];

const OUT_W = 520;
const OUT_H = 560;
const PAD = 22;
const FOOT = 20;
const WHITE = 240;

/** Prefer these phases as panel sources (action + complete). */
const PREFERRED = {
  squat: "3",
  hinge: "2",
  bridge: "3",
  calf: "3",
  abduct: "2",
  walk: "2",
  "zone2-walk": "2",
  thoracic: "2",
  bird: "2",
  deadbug: "2",
  catcamel: "2",
  carry: "1",
  press: "2",
  row: "2",
  grip: "1",
  balance: "1",
  "balance-front": "1",
  wallslide: "1",
};

async function analyze(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels: ch } = info;
  const isFg = (x, y) => {
    const i = (y * w + x) * ch;
    return data[i] < WHITE || data[i + 1] < WHITE || data[i + 2] < WHITE;
  };
  let minX = w,
    minY = h,
    maxX = 0,
    maxY = 0,
    sumX = 0,
    n = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (!isFg(x, y)) continue;
      let neigh = 0;
      if (isFg(x - 1, y)) neigh++;
      if (isFg(x + 1, y)) neigh++;
      if (isFg(x, y - 1)) neigh++;
      if (isFg(x, y + 1)) neigh++;
      if (neigh < 2) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      sumX += x;
      n++;
    }
  }
  if (n < 80) return null;
  return {
    w,
    h,
    minX,
    minY,
    bw: maxX - minX + 1,
    bh: maxY - minY + 1,
    cx: sumX / n,
    botPad: h - 1 - maxY,
    topPad: minY,
    leftPad: minX,
    rightPad: w - 1 - maxX,
  };
}

/** Floor / wide poses: prefer ~50% canvas height so panels aren't postage stamps. */
const FLOOR_NAMES = new Set(["bridge", "thoracic", "bird", "deadbug", "catcamel"]);

async function fitFrom(src, dest, name) {
  const meta = await analyze(src);
  if (!meta) throw new Error("no subject " + src);
  const maxW = OUT_W - PAD * 2;
  const maxH = OUT_H - PAD - FOOT;
  const aspect = meta.bw / meta.bh;
  const isFloor = FLOOR_NAMES.has(name) || aspect > 1.35;
  let s = Math.min(maxH / meta.bh, maxW / meta.bw) * 0.94;
  if (isFloor) {
    const targetH = Math.round(OUT_H * 0.5);
    const sH = targetH / meta.bh;
    const sW = maxW / meta.bw;
    s = Math.min(sH, sW, maxH / meta.bh) * 0.98;
  }
  const newW = Math.max(1, Math.round(meta.bw * s));
  const newH = Math.max(1, Math.round(meta.bh * s));
  const left = Math.max(
    PAD,
    Math.min(OUT_W - newW - PAD, Math.round(OUT_W / 2 - ((meta.cx - meta.minX) / meta.bw) * newW))
  );
  const top = Math.max(PAD, Math.min(OUT_H - FOOT - newH, OUT_H - FOOT - newH));

  const subject = await sharp(src)
    .extract({ left: meta.minX, top: meta.minY, width: meta.bw, height: meta.bh })
    .resize(newW, newH, { kernel: sharp.kernel.lanczos3, fit: "fill" })
    .png()
    .toBuffer();

  const tmp = dest + ".tmp.jpg";
  await sharp({
    create: { width: OUT_W, height: OUT_H, channels: 3, background: { r: 255, g: 255, b: 255 } },
  })
    .composite([{ input: subject, left, top }])
    .jpeg({ quality: 90, mozjpeg: true })
    .toFile(tmp);
  fs.renameSync(tmp, dest);
  return { fill: Math.round((newH / OUT_H) * 100), pad: { L: left, T: top, R: OUT_W - left - newW, B: OUT_H - top - newH } };
}

function pickSource(dir, name) {
  const preferred = PREFERRED[name] || "2";
  const candidates = [preferred, "3", "2", "1", "4"];
  for (const p of candidates) {
    const f = path.join(dir, `${name}-${p}.jpg`);
    if (fs.existsSync(f)) return f;
  }
  return null;
}

async function main() {
  const report = [];
  for (let di = 0; di < DIRS.length; di++) {
    const dir = DIRS[di];
    const label = di === 1 ? "F" : "M";
    const panels = fs.readdirSync(dir).filter((f) => /-panel\.jpg$/i.test(f));
    for (const panel of panels) {
      const name = panel.replace(/-panel\.jpg$/i, "");
      const src = pickSource(dir, name);
      if (!src) {
        console.log(`${label} skip ${panel}: no phase source`);
        continue;
      }
      const before = await analyze(path.join(dir, panel));
      const dest = path.join(dir, panel);
      const res = await fitFrom(src, dest, name);
      const mirror = path.join(MIRRORS[di], panel);
      fs.mkdirSync(path.dirname(mirror), { recursive: true });
      fs.copyFileSync(dest, mirror);
      const after = await analyze(dest);
      report.push({
        g: label,
        panel,
        from: path.basename(src),
        beforeBot: before?.botPad,
        afterBot: after?.botPad,
        afterFill: res.fill,
        afterPad: res.pad,
      });
      console.log(
        `${label} ${panel} ← ${path.basename(src)} fill=${res.fill}% padB=${res.pad.B} botPad=${after?.botPad}`
      );
    }
  }
  fs.writeFileSync(
    path.join(root, "scripts/_rebuild-panels-report.json"),
    JSON.stringify({ report }, null, 2)
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
