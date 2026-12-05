/**
 * Fix real protocol image bugs:
 * 1) Edge-touch crops → pad/scale so subject clears ≥PAD px
 * 2) Tiny floor figures (bridge/thoracic/deadbug) → person-only bbox (ignore grey mat) + max enlarge
 *
 * Usage: node scripts/fix-protocol-image-bugs.mjs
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
const PAD = 14;
const FOOT = 16;
const WHITE = 240;
const FLOOR = /^(bridge|thoracic|deadbug|bird|catcamel)-[1-4]\.jpg$/i;

function isMat(r, g, b) {
  const avg = (r + g + b) / 3;
  const span = Math.max(r, g, b) - Math.min(r, g, b);
  return avg > 140 && avg < 235 && span < 22;
}

function isInk(r, g, b) {
  if (r >= WHITE && g >= WHITE && b >= WHITE) return false;
  if (isMat(r, g, b)) return false;
  return true;
}

async function analyze(file, { ignoreMat = false } = {}) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels: ch } = info;
  const fg = (x, y) => {
    const i = (y * w + x) * ch;
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2];
    return ignoreMat ? isInk(r, g, b) : !(r >= WHITE && g >= WHITE && b >= WHITE);
  };
  let minX = w,
    minY = h,
    maxX = 0,
    maxY = 0,
    sumX = 0,
    n = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (!fg(x, y)) continue;
      let neigh = 0;
      if (fg(x - 1, y)) neigh++;
      if (fg(x + 1, y)) neigh++;
      if (fg(x, y - 1)) neigh++;
      if (fg(x, y + 1)) neigh++;
      if (neigh < 2) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      sumX += x;
      n++;
    }
  }
  if (n < 60) return null;
  // Keep a little mat under the body when ignoring mat for detection.
  if (ignoreMat) {
    minX = Math.max(0, minX - 10);
    maxX = Math.min(w - 1, maxX + 10);
    minY = Math.max(0, minY - 8);
    maxY = Math.min(h - 1, maxY + 14);
  }
  return {
    w,
    h,
    minX,
    minY,
    bw: maxX - minX + 1,
    bh: maxY - minY + 1,
    cx: sumX / n,
    left: minX,
    right: w - 1 - maxX,
    top: minY,
    bot: h - 1 - maxY,
    touch: minX <= 3 || maxX >= w - 4 || minY <= 3 || maxY >= h - 4,
    fillH: (maxY - minY + 1) / h,
  };
}

async function compose(file, meta, scale) {
  const maxW = OUT_W - PAD * 2;
  const maxH = OUT_H - PAD - FOOT;
  const fit = Math.min(maxH / meta.bh, maxW / meta.bw);
  const s = Math.min(scale, fit);
  const newW = Math.max(1, Math.round(meta.bw * s));
  const newH = Math.max(1, Math.round(meta.bh * s));
  const headX = ((meta.cx - meta.minX) / meta.bw) * newW;
  let left = Math.round(OUT_W / 2 - headX);
  left = Math.max(PAD, Math.min(OUT_W - newW - PAD, left));
  left = Math.max(0, Math.min(OUT_W - newW, left));
  const top = Math.max(PAD, Math.min(OUT_H - newH - FOOT, OUT_H - FOOT - newH));

  const subject = await sharp(file)
    .extract({ left: meta.minX, top: meta.minY, width: meta.bw, height: meta.bh })
    .resize(newW, newH, { kernel: sharp.kernel.lanczos3, fit: "fill" })
    .png()
    .toBuffer();

  const tmp = file + ".tmp.jpg";
  await sharp({
    create: { width: OUT_W, height: OUT_H, channels: 3, background: { r: 255, g: 255, b: 255 } },
  })
    .composite([{ input: subject, left, top }])
    .jpeg({ quality: 90, mozjpeg: true })
    .toFile(tmp);
  fs.renameSync(tmp, file);
  return { fill: Math.round((newH / OUT_H) * 100), left, top, newW, newH };
}

function mirror(file, dirIdx) {
  const rel = path.relative(DIRS[dirIdx], file);
  const dest = path.join(MIRRORS[dirIdx], rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(file, dest);
}

async function main() {
  const report = [];
  for (let di = 0; di < DIRS.length; di++) {
    const dir = DIRS[di];
    const label = di === 1 ? "F" : "M";
    for (const f of fs.readdirSync(dir).filter((x) => /\.jpg$/i.test(x))) {
      const file = path.join(dir, f);
      const isFloor = FLOOR.test(f);
      let meta = await analyze(file, { ignoreMat: isFloor });
      if (!meta) continue;

      let need = false;
      let reason = [];
      if (meta.touch) {
        need = true;
        reason.push("edge-touch");
      }
      if (isFloor && meta.fillH < 0.42) {
        need = true;
        reason.push("tiny-floor");
      }
      // Off-center with almost no side room
      if (meta.right <= 3 || meta.left <= 3) {
        need = true;
        reason.push("side-clip");
      }
      if (!need) continue;

      // For floor tiny: use person bbox and max fit.
      // For edge touch: scale to fit with pad (usually scale down slightly).
      const maxW = OUT_W - PAD * 2;
      const maxH = OUT_H - PAD - FOOT;
      const fit = Math.min(maxH / meta.bh, maxW / meta.bw);
      let scale = fit;
      if (!isFloor && meta.touch) {
        // Shrink a touch so padded.
        scale = fit * 0.96;
      }
      const res = await compose(file, meta, scale);
      mirror(file, di);
      const after = await analyze(file, { ignoreMat: false });
      report.push({
        g: label,
        f,
        reason,
        beforeFill: Math.round(meta.fillH * 100),
        afterFill: res.fill,
        afterTouch: after?.touch ?? null,
        afterPad: after ? { L: after.left, R: after.right, T: after.top, B: after.bot } : null,
      });
      console.log(
        `${label} ${f}: ${reason.join("+")} ${Math.round(meta.fillH * 100)}→${res.fill}% touch=${after?.touch}`
      );
    }
  }
  fs.writeFileSync(
    path.join(root, "scripts/_fix-protocol-bugs-report.json"),
    JSON.stringify({ fixed: report.length, report }, null, 2)
  );
  console.log(JSON.stringify({ fixed: report.length }, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
