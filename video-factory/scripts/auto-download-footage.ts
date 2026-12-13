import fs from "node:fs";
import path from "node:path";
import { factoryRoot } from "../src/brand/load";

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const MIN_BYTES = 500 * 1024;
const WANT = 5;

const PAGES: Record<string, string[]> = {
  vialongevita: [
    "https://mixkit.co/free-stock-video/nature/",
    "https://mixkit.co/free-stock-video/wellness/",
    "https://mixkit.co/free-stock-video/sunrise/",
  ],
  burnorwish: [
    "https://mixkit.co/free-stock-video/fire/",
    "https://mixkit.co/free-stock-video/night/",
    "https://mixkit.co/free-stock-video/smoke/",
    "https://mixkit.co/free-stock-video/forest/",
  ],
};

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

async function hdUrls(pageUrl: string): Promise<string[]> {
  const response = await fetch(pageUrl, { headers: { "User-Agent": UA, Accept: "text/html" } });
  if (!response.ok) fail(`Mixkit blocked ${pageUrl} HTTP ${response.status}`);
  const html = await response.text();
  const found = [...html.matchAll(/https:\/\/assets\.mixkit\.co\/videos\/\d+\/\d+-1080\.mp4/g)].map((match) => match[0]);
  return [...new Set(found)];
}

function isMp4(bytes: Buffer): boolean {
  return bytes.length > 12 && bytes.subarray(4, 8).toString("ascii") === "ftyp";
}

async function saveClip(url: string, dest: string): Promise<void> {
  if (fs.existsSync(dest) && fs.statSync(dest).size > MIN_BYTES) {
    const existing = fs.readFileSync(dest);
    if (isMp4(existing.subarray(0, 16))) {
      console.log(`keep ${dest} ${existing.length}`);
      return;
    }
  }
  const response = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "video/mp4,*/*", Referer: "https://mixkit.co/" },
  });
  if (!response.ok) fail(`Mixkit blocked ${url} HTTP ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length <= MIN_BYTES || !isMp4(bytes)) {
    fail(`Mixkit file was not a valid HD mp4 (${bytes.length} bytes): ${url}`);
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, bytes);
  console.log(`saved ${dest} ${bytes.length}`);
}

async function fillBrand(brand: string, pages: string[]): Promise<number> {
  const dir = path.join(factoryRoot, "public", "assets", "real-footage", brand);
  fs.mkdirSync(dir, { recursive: true });
  const urls: string[] = [];
  for (const page of pages) {
    for (const url of await hdUrls(page)) {
      if (!urls.includes(url)) urls.push(url);
    }
  }
  if (urls.length < WANT) fail(`Mixkit listed ${urls.length} HD clips for ${brand}, need ${WANT}`);
  let saved = 0;
  for (const url of urls) {
    if (saved >= WANT) break;
    const name = url.split("/").pop();
    if (!name) continue;
    await saveClip(url, path.join(dir, name));
    saved += 1;
  }
  if (saved < WANT) fail(`Saved ${saved} clips for ${brand}, need ${WANT}`);
  return saved;
}

const counts: Record<string, number> = {};
for (const [brand, pages] of Object.entries(PAGES)) {
  counts[brand] = await fillBrand(brand, pages);
}
console.log(JSON.stringify(counts));
