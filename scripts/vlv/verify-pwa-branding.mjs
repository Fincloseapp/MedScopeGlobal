/**
 * Local assert: ViaLongeVita Flow install/PWA assets are VLV-branded.
 * Run: node scripts/vlv/verify-pwa-branding.mjs
 */
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const required = [
  "public/vialongevita/manifest.webmanifest",
  "public/sw-vlv-flow.js",
  "public/assets/vialongevita/icon-192.png",
  "public/assets/vialongevita/icon-512.png",
  "public/assets/vialongevita/icon-512-maskable.png",
  "public/assets/vialongevita/apple-touch-icon.png",
  "public/assets/vialongevita/install-og.png",
  "public/assets/vialongevita/icon.svg",
  "public/assets/vialongevita/lockup.png",
  "public/_vlv/cs/inzerce.html",
  "public/_vlv/en/inzerce.html",
  "components/protocols/protocol-install.tsx",
  "app/(public)/vialongevita/protokoly/page.tsx",
];

for (const rel of required) {
  const abs = join(root, rel);
  if (!existsSync(abs)) {
    console.error("missing", rel);
    process.exit(1);
  }
}

const manifest = JSON.parse(readFileSync(join(root, "public/vialongevita/manifest.webmanifest"), "utf8"));
const blob = JSON.stringify(manifest).toLowerCase();
if (manifest.name !== "ViaLongeVita Flow") throw new Error(`unexpected name: ${manifest.name}`);
if (manifest.short_name !== "VLV Flow") throw new Error(`unexpected short_name: ${manifest.short_name}`);
if (!String(manifest.start_url || "").includes("/vialongevita/protokoly")) {
  throw new Error(`unexpected start_url: ${manifest.start_url}`);
}
if (manifest.theme_color !== "#1c140c" || manifest.background_color !== "#f6f1e7") {
  throw new Error("unexpected theme/background colors");
}
if (blob.includes("medscope")) throw new Error("manifest still mentions MedScope");

const install = readFileSync(join(root, "components/protocols/protocol-install.tsx"), "utf8");
if (!install.includes("/assets/vialongevita/icon-512.png") && !install.includes("/assets/vialongevita/icon-192.png")) {
  throw new Error("install UI must show the VLV icon");
}
if (!install.includes("MAGAZINE_ORIGIN") || !install.includes("vialongevita.com")) {
  // MAGAZINE_ORIGIN is imported; constant lives in magazine-site.ts
  const site = readFileSync(join(root, "lib/brand/magazine-site.ts"), "utf8");
  if (!site.includes('https://vialongevita.com')) throw new Error("MAGAZINE_ORIGIN must be vialongevita.com");
}

const meta = readFileSync(join(root, "app/(public)/vialongevita/protokoly/page.tsx"), "utf8");
if (!meta.includes('applicationName: "ViaLongeVita Flow"')) {
  throw new Error("protokoly metadata must name ViaLongeVita Flow");
}
if (!meta.includes("/assets/vialongevita/install-og.png")) {
  throw new Error("protokoly OG image must be VLV install art");
}

const inzerce = readFileSync(join(root, "public/_vlv/cs/inzerce.html"), "utf8");
if (!inzerce.includes("/assets/vialongevita/lockup.png")) {
  throw new Error("inzerce shell must use VLV lockup");
}
if (/Logo_Transparent|MedScopeGlobal —/i.test(inzerce)) {
  throw new Error("inzerce shell still has MedScope logo art");
}
const mark = readFileSync(join(root, "components/brand/vialongevita-mark.tsx"), "utf8");
if (!mark.includes("brandLockup")) {
  throw new Error("ViaLongeVitaMark must use MAGAZINE.brandLockup");
}

for (const rel of [
  "public/assets/vialongevita/icon-192.png",
  "public/assets/vialongevita/icon-512.png",
  "public/assets/vialongevita/apple-touch-icon.png",
]) {
  const bytes = readFileSync(join(root, rel));
  if (bytes.length < 400 || bytes[0] !== 0x89 || bytes[1] !== 0x50) {
    throw new Error(`${rel} is not a usable PNG`);
  }
}

console.log(
  JSON.stringify(
    {
      ok: true,
      name: manifest.name,
      short_name: manifest.short_name,
      start_url: manifest.start_url,
      theme_color: manifest.theme_color,
      icons: manifest.icons?.map((i) => `${i.sizes}:${i.purpose || "any"}`),
    },
    null,
    2
  )
);
