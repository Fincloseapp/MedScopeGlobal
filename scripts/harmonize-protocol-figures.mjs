/**
 * Harmonize protocol exercise phase figures so body scale matches within each 1–4 set.
 * Scale proxy = head-band width (clamped). Standing phases 1/4 set the target.
 * Whitens corner glyphs, ignores edge noise, centers on head X.
 *
 * Usage: node scripts/harmonize-protocol-figures.mjs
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
const BG = { r: 255, g: 255, b: 255, alpha: 1 };
const WHITE_THR = 240;
const FOOT_PAD = 14;
const TOP_MAX = 0.92;
/** Corner wipe for phase numerals / residual glyphs (px). */
const CORNER = 72;

async function loadCleanRaw(file) {
  const { data, info } = await sharp(file)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels: ch } = info;
  const buf = Buffer.from(data);
  const wipe = (x0, y0, x1, y1) => {
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const i = (y * w + x) * ch;
        buf[i] = 255;
        buf[i + 1] = 255;
        buf[i + 2] = 255;
        if (ch > 3) buf[i + 3] = 255;
      }
    }
  };
  wipe(0, 0, Math.min(CORNER, w), Math.min(CORNER, h));
  wipe(Math.max(0, w - CORNER), 0, w, Math.min(CORNER, h));
  wipe(0, Math.max(0, h - CORNER), Math.min(CORNER, w), h);
  wipe(Math.max(0, w - CORNER), Math.max(0, h - CORNER), w, h);
  return { data: buf, w, h, ch };
}

async function analyzeFromRaw(data, w, h, ch) {
  const isFg = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    const i = (y * w + x) * ch;
    return data[i] < WHITE_THR || data[i + 1] < WHITE_THR || data[i + 2] < WHITE_THR;
  };

  // Dense columns → keep largest cluster (drops left/right phase glyphs).
  const colCounts = new Array(w).fill(0);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (isFg(x, y)) colCounts[x]++;
    }
  }
  const denseThr = Math.max(6, Math.floor(h * 0.015));
  const clusters = [];
  let cur = null;
  for (let x = 0; x < w; x++) {
    if (colCounts[x] > denseThr) {
      if (!cur || x > cur.end + 8) {
        cur = { start: x, end: x, mass: colCounts[x] };
        clusters.push(cur);
      } else {
        cur.end = x;
        cur.mass += colCounts[x];
      }
    }
  }
  let xLo = 0;
  let xHi = w - 1;
  if (clusters.length) {
    clusters.sort((a, b) => b.mass - a.mass);
    const main = clusters[0];
    const pad = 6;
    xLo = Math.max(0, main.start - pad);
    xHi = Math.min(w - 1, main.end + pad);
  }

  // Count only pixels with ≥2 foreground neighbors (drop speckles).
  let minX = w,
    minY = h,
    maxX = 0,
    maxY = 0,
    found = false;
  let sumX = 0,
    sumY = 0,
    n = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = Math.max(1, xLo); x <= Math.min(w - 2, xHi); x++) {
      if (!isFg(x, y)) continue;
      let neigh = 0;
      if (isFg(x - 1, y)) neigh++;
      if (isFg(x + 1, y)) neigh++;
      if (isFg(x, y - 1)) neigh++;
      if (isFg(x, y + 1)) neigh++;
      if (neigh < 2) continue;
      found = true;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      sumX += x;
      sumY += y;
      n++;
    }
  }
  if (!found || n < 80) return null;
  const bw = maxX - minX + 1;
  const bh = maxY - minY + 1;
  const bandH = Math.max(10, Math.round(bh * 0.12));
  // Head width + head center X: median of row widths / midpoints in top band.
  const rowWidths = [];
  const rowMids = [];
  for (let y = minY; y < minY + bandH; y++) {
    let x1 = w,
      x2 = 0,
      hit = false;
    for (let x = minX; x <= maxX; x++) {
      if (!isFg(x, y)) continue;
      hit = true;
      if (x < x1) x1 = x;
      if (x > x2) x2 = x;
    }
    if (hit) {
      rowWidths.push(x2 - x1 + 1);
      rowMids.push((x1 + x2) / 2);
    }
  }
  rowWidths.sort((a, b) => a - b);
  rowMids.sort((a, b) => a - b);
  let headW = rowWidths.length
    ? rowWidths[Math.floor(rowWidths.length * 0.4)]
    : Math.round(bw * 0.25);
  const headCx = rowMids.length
    ? rowMids[Math.floor(rowMids.length / 2)]
    : (minX + maxX) / 2;
  // Clamp absurd head metrics (arms up / full-bleed false positives).
  const expected = bh / 7.2;
  if (headW > expected * 2.2) headW = expected * 1.15;
  if (headW < expected * 0.45) headW = expected * 0.7;
  headW = Math.max(18, Math.min(headW, bw));
  return {
    w,
    h,
    minX,
    minY,
    maxX,
    maxY,
    bw,
    bh,
    headW,
    headCx,
    cx: sumX / n,
    cy: sumY / n,
  };
}

async function analyze(file) {
  const { data, w, h, ch } = await loadCleanRaw(file);
  return analyzeFromRaw(data, w, h, ch);
}

function groupPhases(dir) {
  const files = fs.readdirSync(dir).filter((f) => /^.+-[1-4]\.jpg$/i.test(f));
  const groups = new Map();
  for (const f of files) {
    const m = f.match(/^(.+)-([1-4])\.jpg$/i);
    if (!m) continue;
    const key = m[1];
    if (!groups.has(key)) groups.set(key, {});
    groups.get(key)[m[2]] = path.join(dir, f);
  }
  return groups;
}

async function writeComposed(srcPath, meta, scale, outPath) {
  const fitScale = Math.min((OUT_H * TOP_MAX) / meta.bh, OUT_W / Math.max(meta.bw, 1));
  const s = Math.min(scale, fitScale);
  let newW = Math.max(1, Math.round(meta.bw * s));
  let newH = Math.max(1, Math.round(meta.bh * s));
  if (newW > OUT_W) {
    const r = OUT_W / newW;
    newW = OUT_W;
    newH = Math.max(1, Math.round(newH * r));
  }
  if (newH > OUT_H - FOOT_PAD) {
    const r = (OUT_H - FOOT_PAD) / newH;
    newH = OUT_H - FOOT_PAD;
    newW = Math.max(1, Math.round(newW * r));
  }

  // Center on head X within the crop (more stable than full-body mass with arms).
  const headInCrop = meta.headCx - meta.minX;
  const headX = (headInCrop / meta.bw) * newW;
  let left = Math.round(OUT_W / 2 - headX);
  left = Math.max(0, Math.min(OUT_W - newW, left));
  const top = Math.max(0, Math.min(OUT_H - newH, OUT_H - FOOT_PAD - newH));

  // Extract from corner-cleaned buffer so glyphs never appear in output.
  const { data, w, h, ch } = await loadCleanRaw(srcPath);
  const cleaned = await sharp(data, { raw: { width: w, height: h, channels: ch } })
    .extract({ left: meta.minX, top: meta.minY, width: meta.bw, height: meta.bh })
    .resize(newW, newH, { kernel: sharp.kernel.lanczos3, fit: "fill" })
    .png()
    .toBuffer();

  await sharp({
    create: { width: OUT_W, height: OUT_H, channels: 3, background: BG },
  })
    .composite([{ input: cleaned, left, top }])
    .jpeg({ quality: 88, mozjpeg: true })
    .toFile(outPath);
}

async function harmonizeGroup(pathsByPhase) {
  const phases = ["1", "2", "3", "4"].filter((p) => pathsByPhase[p]);
  if (phases.length < 2) return { changed: 0 };

  const metas = {};
  for (const p of phases) {
    metas[p] = await analyze(pathsByPhase[p]);
    if (!metas[p]) throw new Error(`no subject in ${pathsByPhase[p]}`);
  }

  const standing = ["1", "4"].filter((p) => metas[p]);
  let targetHead;
  if (standing.length) {
    targetHead = standing.reduce((s, p) => s + metas[p].headW, 0) / standing.length;
  } else {
    const vals = phases.map((p) => metas[p].headW).sort((a, b) => a - b);
    targetHead = vals[Math.floor(vals.length / 2)];
  }

  let maxTarget = targetHead;
  for (const p of phases) {
    const m = metas[p];
    const maxScale = Math.min((OUT_H * TOP_MAX) / m.bh, OUT_W / m.bw);
    maxTarget = Math.min(maxTarget, m.headW * maxScale);
  }
  targetHead = Math.max(22, maxTarget);

  let changed = 0;
  for (const p of phases) {
    const m = metas[p];
    const scale = targetHead / m.headW;
    const tmp = pathsByPhase[p] + ".tmp.jpg";
    await writeComposed(pathsByPhase[p], m, scale, tmp);
    fs.renameSync(tmp, pathsByPhase[p]);
    changed += 1;
  }
  return { changed, targetHead: Math.round(targetHead) };
}

function mirrorFile(src, destRoot, srcRoot) {
  const rel = path.relative(srcRoot, src);
  const dest = path.join(destRoot, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

async function main() {
  let totalGroups = 0;
  let totalChanged = 0;
  const report = [];

  for (let di = 0; di < DIRS.length; di++) {
    const dir = DIRS[di];
    if (!fs.existsSync(dir)) continue;
    const groups = groupPhases(dir);
    for (const [name, pathsByPhase] of groups) {
      totalGroups += 1;
      const before = {};
      for (const p of Object.keys(pathsByPhase)) {
        const a = await analyze(pathsByPhase[p]);
        before[p] = a ? Math.round(a.headW) : null;
      }
      const res = await harmonizeGroup(pathsByPhase);
      totalChanged += res.changed;
      const after = {};
      for (const p of Object.keys(pathsByPhase)) {
        const a = await analyze(pathsByPhase[p]);
        after[p] = a ? Math.round(a.headW) : null;
        mirrorFile(pathsByPhase[p], MIRRORS[di], dir);
      }
      report.push({
        dir: path.basename(dir) === "female" ? "female" : "male",
        name,
        targetHead: res.targetHead,
        before,
        after,
      });
      console.log(
        `${path.basename(dir) === "female" ? "F" : "M"} ${name}: target=${res.targetHead} ${JSON.stringify(before)} → ${JSON.stringify(after)}`
      );
    }
  }

  for (let di = 0; di < DIRS.length; di++) {
    const dir = DIRS[di];
    for (const f of fs.readdirSync(dir).filter((x) => /-panel\.jpg$/i.test(x))) {
      mirrorFile(path.join(dir, f), MIRRORS[di], dir);
    }
  }

  console.log(JSON.stringify({ totalGroups, totalChanged }, null, 2));
  fs.writeFileSync(
    path.join(root, "scripts/_harmonize-report.json"),
    JSON.stringify({ totalGroups, totalChanged, report }, null, 2)
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
