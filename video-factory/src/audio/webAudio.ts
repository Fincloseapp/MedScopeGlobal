import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import type { RitualMode } from "../types";

const bedSource = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "offline-bed.js"), "utf8");

export async function renderWebAudioBed(
  chrome: string,
  duration: number,
  seed: number,
  outPath: string,
  ritual?: RitualMode,
): Promise<void> {
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--mute-audio"],
  });
  try {
    const page = await browser.newPage();
    const spec = { duration, seed, sampleRate: 44100, ritual };
    const encoded = await page.evaluate(
      (code, input) => {
        const run = (0, eval)(`(${code})`);
        return run(input);
      },
      bedSource,
      spec,
    );
    if (typeof encoded !== "string" || encoded.length < 100) {
      throw new Error("Web Audio offline render returned an empty bed");
    }
    fs.writeFileSync(outPath, Buffer.from(encoded, "base64"));
  } finally {
    await browser.close();
  }
}
