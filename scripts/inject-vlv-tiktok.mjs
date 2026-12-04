import fs from "node:fs";
import path from "node:path";

const SRC =
  "https://www.tiktok.com/player/v1/7714867332664872214?embed_from=webapp_share&music_info=1&description=1&autoplay=1&muted=1";
const TITLE =
  "Science-backed health and longevity—without unnecessary supplements. Explore our Magazine, Longevity Guide, Health Quizzes and ViaLongeVita manuals at vialongevita.com";

function embed(locale) {
  const label = locale === "en" ? "ViaLongeVita on TikTok" : "ViaLongeVita na TikToku";
  const title = TITLE.replaceAll('"', "&quot;");
  return (
    `<style data-vlv-tiktok="1">.vlv-tiktok{display:flex;justify-content:center;margin:1.25rem 0 0;padding:0 1rem}.vlv-tiktok-frame{width:min(100%,325px);aspect-ratio:325/578;position:relative;max-width:100%}.vlv-tiktok-frame iframe{position:absolute;inset:0;width:100%;height:100%;border:0;border-radius:12px;background:#0a0a0a}</style>` +
    `<section class="vlv-tiktok" aria-label="${label}" data-vlv-tiktok-embed="1"><div class="vlv-tiktok-frame">` +
    `<iframe height="578" width="325" src="${SRC}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture; web-share" title="${title}" allowfullscreen loading="lazy"></iframe>` +
    `</div></section>`
  );
}

function patch(file, locale) {
  let html = fs.readFileSync(file, "utf8");
  html = html.replace(/<style data-vlv-tiktok="1">[\s\S]*?<\/style>/g, "");
  html = html.replace(/<section class="vlv-tiktok"[\s\S]*?<\/section>/g, "");

  const needle = '</header><section class="vlv-spread"';
  if (html.includes(needle)) {
    html = html.replace(needle, `</header>${embed(locale)}<section class="vlv-spread"`);
  } else {
    const heroAt = html.indexOf('class="vlv-hero"');
    if (heroAt < 0) throw new Error(`no vlv-hero in ${file}`);
    const close = html.indexOf("</header>", heroAt);
    if (close < 0) throw new Error(`no hero close in ${file}`);
    html = html.slice(0, close + "</header>".length) + embed(locale) + html.slice(close + "</header>".length);
  }

  if (!html.includes('data-vlv-tiktok-embed="1"')) throw new Error(`inject failed ${file}`);
  if (!html.includes("autoplay=1") || !html.includes("muted=1") || !html.includes('loading="lazy"')) {
    throw new Error(`missing autoplay/muted/lazy in ${file}`);
  }
  fs.writeFileSync(file, html);
  console.log("patched", path.relative(process.cwd(), file), fs.statSync(file).size);
}

const root = process.cwd();
const files = [
  ["public/_vlv/cs.html", "cs"],
  ["public/_vlv/en.html", "en"],
  [".open-next/assets/_vlv/cs.html", "cs"],
  [".open-next/assets/_vlv/en.html", "en"],
];

for (const [rel, locale] of files) {
  patch(path.resolve(root, rel), locale);
}
