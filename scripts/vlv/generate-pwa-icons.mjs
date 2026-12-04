/**
 * Rebuild ViaLongeVita Flow PWA icons (truecolor PNG).
 * Run: node scripts/vlv/generate-pwa-icons.mjs
 */
import zlib from "node:zlib";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");
const outDir = path.join(root, "public/assets/vialongevita");

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeB = Buffer.from(type);
  const crcB = Buffer.alloc(4);
  crcB.writeUInt32BE(crc32(Buffer.concat([typeB, data])));
  return Buffer.concat([len, typeB, data, crcB]);
}

function png(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function fill(rgba, w, h, x0, y0, x1, y1, r, g, b, a = 255) {
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const i = (y * w + x) * 4;
      rgba[i] = r;
      rgba[i + 1] = g;
      rgba[i + 2] = b;
      rgba[i + 3] = a;
    }
  }
}

function circle(rgba, w, h, cx, cy, rad, r, g, b, a = 255) {
  const r2 = rad * rad;
  for (let y = Math.floor(cy - rad); y <= cy + rad; y++) {
    for (let x = Math.floor(cx - rad); x <= cx + rad; x++) {
      const dx = x - cx + 0.5;
      const dy = y - cy + 0.5;
      if (dx * dx + dy * dy > r2) continue;
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const i = (y * w + x) * 4;
      rgba[i] = r;
      rgba[i + 1] = g;
      rgba[i + 2] = b;
      rgba[i + 3] = a;
    }
  }
}

function stroke(rgba, w, h, x0, y0, x1, y1, col, th) {
  const steps = Math.max(w, h) * 2;
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    fill(
      rgba,
      w,
      h,
      Math.floor(x - th / 2),
      Math.floor(y - th / 2),
      Math.floor(x + th / 2) + 1,
      Math.floor(y + th / 2) + 1,
      col[0],
      col[1],
      col[2]
    );
  }
}

function drawMark(rgba, w, h, { pad = 0.12, maskable = false } = {}) {
  const bg = maskable ? [5, 11, 29] : [2, 29, 51];
  fill(rgba, w, h, 0, 0, w, h, bg[0], bg[1], bg[2]);
  const inset = Math.floor(w * (maskable ? 0.22 : pad));
  const left = inset;
  const right = w - inset;
  const top = inset;
  const bottom = h - inset;
  const gold = [212, 175, 55];
  const blue = [126, 182, 214];
  const thickness = Math.max(2, Math.floor(w * 0.06));
  const midX = Math.floor(w / 2);
  const midY = bottom - Math.floor((bottom - top) * 0.08);
  const tipY = top + Math.floor((bottom - top) * 0.08);
  stroke(rgba, w, h, left + w * 0.08, tipY, midX, midY, gold, thickness);
  stroke(rgba, w, h, right - w * 0.08, tipY, midX, midY, gold, thickness);
  const uy = Math.floor(midY - (bottom - top) * 0.18);
  fill(
    rgba,
    w,
    h,
    Math.floor(midX - w * 0.12),
    uy,
    Math.floor(midX + w * 0.12),
    uy + Math.max(2, Math.floor(w * 0.015)),
    gold[0],
    gold[1],
    gold[2]
  );
  circle(rgba, w, h, right - w * 0.05, tipY + w * 0.05, Math.max(2, Math.floor(w * 0.045)), blue[0], blue[1], blue[2]);
}

function make(size, opts = {}) {
  const rgba = Buffer.alloc(size * size * 4);
  drawMark(rgba, size, size, opts);
  return png(size, size, rgba);
}

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, "icon-192.png"), make(192));
fs.writeFileSync(path.join(outDir, "icon-512.png"), make(512));
fs.writeFileSync(path.join(outDir, "icon-512-maskable.png"), make(512, { maskable: true }));
fs.writeFileSync(path.join(outDir, "apple-touch-icon.png"), make(180));

const splashW = 1200;
const splashH = 630;
const splash = Buffer.alloc(splashW * splashH * 4);
fill(splash, splashW, splashH, 0, 0, splashW, splashH, 246, 241, 231);
const card = 420;
const cx = (splashW - card) / 2;
const cy = (splashH - card) / 2 - 20;
const cardBuf = Buffer.alloc(card * card * 4);
drawMark(cardBuf, card, card, { pad: 0.14 });
for (let y = 0; y < card; y++) {
  for (let x = 0; x < card; x++) {
    const si = ((Math.floor(cy) + y) * splashW + Math.floor(cx) + x) * 4;
    const ci = (y * card + x) * 4;
    splash[si] = cardBuf[ci];
    splash[si + 1] = cardBuf[ci + 1];
    splash[si + 2] = cardBuf[ci + 2];
    splash[si + 3] = 255;
  }
}
fs.writeFileSync(path.join(outDir, "install-og.png"), png(splashW, splashH, splash));
console.log("ViaLongeVita PWA icons written to", outDir);
