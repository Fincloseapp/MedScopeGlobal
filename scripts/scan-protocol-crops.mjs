/**
 * Flag protocol JPGs that look mid-body cropped (subject incomplete vs sibling phases).
 * Heuristic: among name-{1..4}, pick tallest complete sibling; flag if this file's
 * subject height is < 82% of best sibling AND bottom pad is high relative to that loss.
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
const WHITE = 240;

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
      n++;
    }
  }
  if (n < 80) return null;
  return {
    w,
    h,
    bh: maxY - minY + 1,
    bw: maxX - minX + 1,
    botPad: h - 1 - maxY,
    topPad: minY,
    leftPad: minX,
    rightPad: w - 1 - maxX,
    fillH: Math.round(((maxY - minY + 1) / h) * 100),
    edgeTouches: [
      minY <= 2 ? "T" : null,
      h - 1 - maxY <= 2 ? "B" : null,
      minX <= 2 ? "L" : null,
      w - 1 - maxX <= 2 ? "R" : null,
    ].filter(Boolean),
  };
}

async function main() {
  const flags = [];
  for (let di = 0; di < DIRS.length; di++) {
    const dir = DIRS[di];
    const label = di === 1 ? "F" : "M";
    const files = fs.readdirSync(dir).filter((f) => /\.jpe?g$/i.test(f));
    const byBase = new Map();
    for (const f of files) {
      const m = f.match(/^(.+?)-(?:panel|[1-4])\.jpg$/i);
      if (!m) continue;
      const base = m[1].toLowerCase();
      if (!byBase.has(base)) byBase.set(base, []);
      byBase.get(base).push(f);
    }
    for (const [base, group] of byBase) {
      const metas = [];
      for (const f of group) {
        const a = await analyze(path.join(dir, f));
        if (a) metas.push({ f, ...a });
      }
      if (!metas.length) continue;
      const bestBh = Math.max(...metas.map((m) => m.bh));
      for (const m of metas) {
        const ratio = m.bh / bestBh;
        const edge = m.edgeTouches.length;
        const suspect =
          (ratio < 0.82 && m.botPad > 40) ||
          edge > 0 ||
          (/-panel\.jpg$/i.test(m.f) && m.botPad < 12 && m.fillH > 92);
        if (suspect) {
          flags.push({
            g: label,
            file: m.f,
            fillH: m.fillH,
            bhRatio: Math.round(ratio * 100),
            botPad: m.botPad,
            edges: m.edgeTouches.join("") || "-",
            bestBh,
            thisBh: m.bh,
          });
        }
      }
    }
  }
  console.log(JSON.stringify({ flagCount: flags.length, flags }, null, 2));
  fs.writeFileSync(path.join(root, "scripts/_crop-scan-report.json"), JSON.stringify({ flags }, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
