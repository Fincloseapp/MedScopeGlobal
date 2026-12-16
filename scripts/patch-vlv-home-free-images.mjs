/**
 * Free Workers: rewrite home shell Next image optimizer URLs to direct STATIC assets,
 * and point install-og at a shipped file.
 *
 * Usage: node scripts/patch-vlv-home-free-images.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const files = [
  "cloudflare/vlv-static/public/_vlv/cs.html",
  "cloudflare/vlv-static/public/_vlv/cs/index.html",
  "cloudflare/vlv-static/public/_vlv/cs/vialongevita.html",
  "cloudflare/vlv-static/public/_vlv/en.html",
  "cloudflare/vlv-static/public/_vlv/en/index.html",
  "cloudflare/vlv-static/public/_vlv/en/vialongevita.html",
  "public/_vlv/cs.html",
  "public/_vlv/cs/index.html",
  "public/_vlv/cs/vialongevita.html",
  "public/_vlv/en.html",
  "public/_vlv/en/index.html",
  "public/_vlv/en/vialongevita.html",
];

function rewrite(html) {
  let out = String(html || "");
  // /_next/image?url=%2Fassets%2F...&w=...&q=...  (also &amp;)
  out = out.replace(/\/_next\/image\?url=([^"'&\s]+)(?:&amp;|&)w=\d+(?:&amp;|&)q=\d+/gi, (_, enc) => {
    try {
      const decoded = decodeURIComponent(enc);
      return decoded.startsWith("/") ? decoded : `/${decoded}`;
    } catch {
      return _;
    }
  });
  // Collapse srcset entries that all point at the same direct asset after rewrite.
  out = out.replace(/srcset="([^"]+)"/gi, (full, set) => {
    const parts = set
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => {
        const [u, d] = p.split(/\s+/);
        return { u, d: d || "" };
      });
    const unique = [...new Set(parts.map((p) => p.u))];
    if (unique.length === 1 && parts.length > 1) {
      return `srcset="${unique[0]}"`;
    }
    return full;
  });
  out = out.replace(/imagesrcset="([^"]+)"/gi, (full, set) => {
    const parts = set
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => {
        const [u, d] = p.split(/\s+/);
        return { u, d: d || "" };
      });
    const unique = [...new Set(parts.map((p) => p.u))];
    if (unique.length === 1 && parts.length > 1) {
      return `imagesrcset="${unique[0]}"`;
    }
    return full;
  });
  out = out.replace(/\/assets\/vialongevita\/install-og\.png/gi, "/assets/vialongevita/og-default.png");
  return out;
}

let n = 0;
for (const rel of files) {
  const abs = path.join(root, rel);
  if (!fs.existsSync(abs)) continue;
  const before = fs.readFileSync(abs, "utf8");
  const after = rewrite(before);
  if (after !== before) {
    fs.writeFileSync(abs, after);
    n++;
    console.log("patched", rel);
  } else {
    console.log("unchanged", rel);
  }
}
console.log("done", n);
