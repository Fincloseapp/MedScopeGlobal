/**
 * Polish ALL protocol exercise card images (male + female):
 * - Install full-bike zone2-bike from generated sources
 * - Fit every phase / single / panel into 520×560 with consistent card presence
 * - Standing sets keep head-band scale (fixed camera) + fill boost
 * - Wide/floor poses: trim sparse limb tips so height can grow
 *
 * Usage: node scripts/polish-protocol-card-scale.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MALE_DIR = path.join(
  root,
  "cloudflare/vlv-static/public/assets/vialongevita/protocols/exercises"
);
const FEMALE_DIR = path.join(MALE_DIR, "female");
const MIRRORS = [
  path.join(root, "public/assets/vialongevita/protocols/exercises"),
  path.join(root, "public/assets/vialongevita/protocols/exercises/female"),
];

const OUT_W = 520;
const OUT_H = 560;
const BG = { r: 255, g: 255, b: 255, alpha: 1 };
const WHITE_THR = 240;
const FOOT_PAD = 16;
const SIDE_PAD = 14;
const TOP_PAD = 16;
const CORNER = 64;
const TARGET_FILL = 0.86;
const MIN_FILL = 0.70;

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
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * ch;
      const r = buf[i];
      const g = buf[i + 1];
      const b = buf[i + 2];
      if (b > 170 && g > 140 && r < 120 && b - r > 60) {
        buf[i] = 255;
        buf[i + 1] = 255;
        buf[i + 2] = 255;
      }
    }
  }
  return { data: buf, w, h, ch };
}

function trimWideColumns(colCounts, xLo, xHi, bh, opts = {}) {
  const { keepMass = 0.94, minFill = MIN_FILL } = opts;
  const frameMaxW = OUT_W - SIDE_PAD * 2;
  const slice = [];
  let total = 0;
  for (let x = xLo; x <= xHi; x++) {
    const m = colCounts[x] || 0;
    slice.push({ x, m });
    total += m;
  }
  if (!total) return { xLo, xHi };

  // Drop sparse tips by cumulative mass.
  let acc = 0;
  let left = xLo;
  let right = xHi;
  const low = (1 - keepMass) / 2;
  for (const { x, m } of slice) {
    acc += m;
    if (acc / total >= low) {
      left = x;
      break;
    }
  }
  acc = 0;
  for (let i = slice.length - 1; i >= 0; i--) {
    acc += slice[i].m;
    if (acc / total >= low) {
      right = slice[i].x;
      break;
    }
  }

  // Aspect cap so height can reach minFill on the card.
  const neededScale = (minFill * OUT_H) / Math.max(bh, 1);
  const aspectForMinFill = frameMaxW / Math.max(neededScale * bh, 1);
  const maxAspect = Math.max(1.35, Math.min(2.15, aspectForMinFill));
  let bw = right - left + 1;
  const maxW = Math.max(130, Math.round(bh * maxAspect));
  if (bw > maxW) {
    let best = left;
    let bestMass = -1;
    for (let start = left; start + maxW - 1 <= right; start++) {
      let mass = 0;
      for (let x = start; x < start + maxW; x++) mass += colCounts[x] || 0;
      if (mass > bestMass) {
        bestMass = mass;
        best = start;
      }
    }
    left = best;
    right = best + maxW - 1;
  }
  return { xLo: left, xHi: right };
}

async function analyze(file, { wideTrim = false } = {}) {
  const { data, w, h, ch } = await loadCleanRaw(file);
  const isFg = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    const i = (y * w + x) * ch;
    return data[i] < WHITE_THR || data[i + 1] < WHITE_THR || data[i + 2] < WHITE_THR;
  };

  const colCounts = new Array(w).fill(0);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (isFg(x, y)) colCounts[x]++;
    }
  }
  const denseThr = Math.max(6, Math.floor(h * 0.012));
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
    xLo = Math.max(0, main.start - 6);
    xHi = Math.min(w - 1, main.end + 6);
  }

  // First pass bbox for height.
  let minX = w,
    minY = h,
    maxX = 0,
    maxY = 0,
    found = false;
  let sumX = 0,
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
      n++;
    }
  }
  if (!found || n < 80) return null;
  let bh = maxY - minY + 1;

  if (wideTrim || (maxX - minX + 1) / bh > 1.9 || bh / h < 0.55) {
    const trimmed = trimWideColumns(colCounts, minX, maxX, bh, {
      keepMass: 0.94,
      minFill: MIN_FILL,
    });
    xLo = trimmed.xLo;
    xHi = trimmed.xHi;
    minX = w;
    minY = h;
    maxX = 0;
    maxY = 0;
    found = false;
    sumX = 0;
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
        n++;
      }
    }
    if (!found || n < 80) return null;
    bh = maxY - minY + 1;
  }

  const bw = maxX - minX + 1;
  const bandH = Math.max(10, Math.round(bh * 0.12));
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
  const expected = bh / 7.2;
  if (headW > expected * 2.2) headW = expected * 1.15;
  if (headW < expected * 0.45) headW = expected * 0.7;
  headW = Math.max(18, Math.min(headW, bw));
  const headCx = rowMids.length ? rowMids[Math.floor(rowMids.length / 2)] : sumX / n;
  return { w, h, minX, minY, maxX, maxY, bw, bh, headW, headCx, cx: sumX / n };
}

async function writeComposed(srcPath, meta, scale, outPath) {
  const maxW = OUT_W - SIDE_PAD * 2;
  const maxH = OUT_H - TOP_PAD - FOOT_PAD;
  const fitScale = Math.min(maxH / meta.bh, maxW / Math.max(meta.bw, 1));
  const s = Math.min(scale, fitScale);
  let newW = Math.max(1, Math.round(meta.bw * s));
  let newH = Math.max(1, Math.round(meta.bh * s));
  if (newW > maxW) {
    const r = maxW / newW;
    newW = maxW;
    newH = Math.max(1, Math.round(newH * r));
  }
  if (newH > maxH) {
    const r = maxH / newH;
    newH = maxH;
    newW = Math.max(1, Math.round(newW * r));
  }

  const headInCrop = meta.headCx - meta.minX;
  const headX = (headInCrop / meta.bw) * newW;
  let left = Math.round(OUT_W / 2 - headX);
  left = Math.max(0, Math.min(OUT_W - newW, left));
  const top = Math.max(0, Math.min(OUT_H - newH, OUT_H - FOOT_PAD - newH));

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
    .jpeg({ quality: 90, mozjpeg: true })
    .toFile(outPath);

  return { newW, newH, fill: newH / OUT_H, scale: s };
}

function groupPhases(dir) {
  const files = fs.readdirSync(dir).filter((f) => /^.+-[1-4]\.jpg$/i.test(f));
  const groups = new Map();
  for (const f of files) {
    const m = f.match(/^(.+)-([1-4])\.jpg$/i);
    if (!m) continue;
    if (!groups.has(m[1])) groups.set(m[1], {});
    groups.get(m[1])[m[2]] = path.join(dir, f);
  }
  return groups;
}

function mirrorFile(src, destRoot, srcRoot) {
  const rel = path.relative(srcRoot, src);
  const dest = path.join(destRoot, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

async function fitOne(srcPath, outPath, { wideTrim = false, preferFill = TARGET_FILL } = {}) {
  const meta = await analyze(srcPath, { wideTrim });
  if (!meta) throw new Error(`no subject in ${srcPath}`);
  const maxW = OUT_W - SIDE_PAD * 2;
  const maxH = OUT_H - TOP_PAD - FOOT_PAD;
  const fit = Math.min(maxH / meta.bh, maxW / Math.max(meta.bw, 1));
  let scale = (preferFill * OUT_H) / meta.bh;
  if (scale * meta.bh / OUT_H < MIN_FILL) scale = (MIN_FILL * OUT_H) / meta.bh;
  scale = Math.min(scale, fit);
  // Prefer using available card space.
  scale = Math.max(scale, fit * 0.95);
  scale = Math.min(scale, fit);
  return writeComposed(srcPath, meta, scale, outPath);
}

async function polishGroup(pathsByPhase) {
  const phases = ["1", "2", "3", "4"].filter((p) => pathsByPhase[p]);
  if (phases.length < 2) return null;

  // Probe without trim first.
  const probe = {};
  for (const p of phases) {
    probe[p] = await analyze(pathsByPhase[p], { wideTrim: false });
    if (!probe[p]) throw new Error(`no subject in ${pathsByPhase[p]}`);
  }
  const maxFillNow = Math.max(...phases.map((p) => probe[p].bh / OUT_H));
  const isFloor = maxFillNow < 0.58;

  const maxW = OUT_W - SIDE_PAD * 2;
  const maxH = OUT_H - TOP_PAD - FOOT_PAD;

  if (isFloor) {
    // Keep the whole body in frame (no limb trim). Scale to max contain fit.
    const fills = {};
    for (const p of phases) {
      const m = probe[p];
      const fit = Math.min(maxH / m.bh, maxW / Math.max(m.bw, 1));
      const tmp = pathsByPhase[p] + ".tmp.jpg";
      const res = await writeComposed(pathsByPhase[p], m, fit, tmp);
      fs.renameSync(tmp, pathsByPhase[p]);
      fills[p] = Math.round(res.fill * 100);
    }
    return { mode: "floor-fit", fills };
  }

  const metas = {};
  for (const p of phases) {
    metas[p] = probe[p];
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
    const fit = Math.min(maxH / m.bh, maxW / m.bw);
    maxTarget = Math.min(maxTarget, m.headW * fit);
  }
  targetHead = Math.max(22, maxTarget);

  const refPhase =
    standing.find((p) => metas[p].bh === Math.max(...standing.map((x) => metas[x].bh))) ||
    phases.reduce((a, b) => (metas[a].bh >= metas[b].bh ? a : b));
  const ref = metas[refPhase];
  const refH = ref.bh * (targetHead / ref.headW);
  let boost = 1;
  if (refH / OUT_H < TARGET_FILL) boost = (TARGET_FILL * OUT_H) / refH;
  for (const p of phases) {
    const m = metas[p];
    const base = (targetHead / m.headW) * boost;
    const fit = Math.min(maxH / m.bh, maxW / m.bw);
    if (base > fit) boost = Math.min(boost, fit / (targetHead / m.headW));
  }
  boost = Math.max(1, boost);

  const fills = {};
  for (const p of phases) {
    const m = metas[p];
    const scale = (targetHead / m.headW) * boost;
    const tmp = pathsByPhase[p] + ".tmp.jpg";
    const res = await writeComposed(pathsByPhase[p], m, scale, tmp);
    fs.renameSync(tmp, pathsByPhase[p]);
    fills[p] = Math.round(res.fill * 100);
  }
  return { mode: "head-match", targetHead: Math.round(targetHead * boost), boost: +boost.toFixed(3), fills };
}

async function installBikes() {
  const sources = [
    {
      src: path.join(root, "_gen_zone2-bike-male.jpg"),
      dest: path.join(MALE_DIR, "zone2-bike.jpg"),
      mirror: path.join(MIRRORS[0], "zone2-bike.jpg"),
    },
    {
      src: path.join(root, "_gen_zone2-bike-female.jpg"),
      dest: path.join(FEMALE_DIR, "zone2-bike.jpg"),
      mirror: path.join(MIRRORS[1], "zone2-bike.jpg"),
    },
  ];
  for (const { src, dest, mirror } of sources) {
    if (!fs.existsSync(src)) throw new Error(`missing bike source ${src}`);
    const tmp = dest + ".tmp.jpg";
    // Full bike must remain visible — contain fit, no wide trim.
    const res = await fitOne(src, tmp, { wideTrim: false, preferFill: 0.78 });
    fs.renameSync(tmp, dest);
    fs.mkdirSync(path.dirname(mirror), { recursive: true });
    fs.copyFileSync(dest, mirror);
    const tag = dest.includes(`${path.sep}female${path.sep}`) ? "F" : "M";
    console.log(`bike ${tag} fill=${Math.round(res.fill * 100)}%`);
  }
}

async function main() {
  await installBikes();
  const report = [];

  for (const [label, dir, mirrorIdx] of [
    ["M", MALE_DIR, 0],
    ["F", FEMALE_DIR, 1],
  ]) {
    const groups = groupPhases(dir);
    for (const [name, pathsByPhase] of groups) {
      const res = await polishGroup(pathsByPhase);
      for (const p of Object.keys(pathsByPhase)) {
        mirrorFile(pathsByPhase[p], MIRRORS[mirrorIdx], dir);
      }
      report.push({ gender: label, name, ...res });
      console.log(
        `${label} ${name}: ${res.mode} ${res.boost ? `boost=${res.boost} ` : ""}fills=${JSON.stringify(res.fills)}`
      );
    }

    for (const f of fs.readdirSync(dir)) {
      if (!/\.jpg$/i.test(f)) continue;
      if (/-[1-4]\.jpg$/i.test(f)) continue;
      if (f === "zone2-bike.jpg") continue;
      const src = path.join(dir, f);
      const tmp = src + ".tmp.jpg";
      const res = await fitOne(src, tmp, {
        wideTrim: /-panel\.jpg$/i.test(f),
        preferFill: TARGET_FILL,
      });
      fs.renameSync(tmp, src);
      mirrorFile(src, MIRRORS[mirrorIdx], dir);
      console.log(`${label} single ${f}: fill=${Math.round(res.fill * 100)}%`);
    }
  }

  fs.writeFileSync(
    path.join(root, "scripts/_polish-card-scale-report.json"),
    JSON.stringify({ report }, null, 2)
  );
  console.log(JSON.stringify({ groups: report.length }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
