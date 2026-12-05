import fs from "node:fs";
import path from "node:path";

/** English posts — every non-cs locale. */
const IDS_EN = ["7714867332664872214", "7714458462025581590"];

/** Czech posts for `/cs` only. */
const IDS_CS = ["7714864164161867030"];

const TITLE_EN =
  "Science-backed health and longevity—without unnecessary supplements. Explore our Magazine, Longevity Guide, Health Quizzes and ViaLongeVita manuals at vialongevita.com";

const TITLE_CS =
  "Vědecky podložené zdraví a dlouhověkost — bez zbytečných doplňků. Magazín, průvodce dlouhověkosti, zdravotní kvízy a návody ViaLongeVita na vialongevita.com";

function isCs(locale) {
  return !locale || locale === "cs" || String(locale).startsWith("cs");
}

function postIdsFor(locale) {
  if (isCs(locale) && IDS_CS.length > 0) return IDS_CS;
  return IDS_EN;
}

function playlistKey(locale) {
  if (!isCs(locale)) return "en";
  return IDS_CS.length > 0 ? "cs" : "cs-pending";
}

function playerSrc(id, autoplay = true) {
  return (
    `https://www.tiktok.com/player/v1/${id}` +
    `?embed_from=webapp_share&music_info=1&description=1&autoplay=${autoplay ? "1" : "0"}` +
    `&muted=1&rel=0&loop=0`
  );
}

function embed(locale) {
  const cs = isCs(locale);
  const ids = postIdsFor(locale);
  if (ids.length === 0) return "";
  const label = cs ? "ViaLongeVita na TikToku" : "ViaLongeVita on TikTok";
  const title = (cs ? TITLE_CS : TITLE_EN).replaceAll('"', "&quot;");
  const first = playerSrc(ids[0], true);
  const idsJson = JSON.stringify(ids);
  const key = playlistKey(locale);
  return (
    `<style data-vlv-tiktok="1">.vlv-tiktok{display:flex;justify-content:center;margin:1.25rem 0 0;padding:0 1rem}.vlv-tiktok-frame{width:min(100%,325px);aspect-ratio:325/578;position:relative;max-width:100%}.vlv-tiktok-frame iframe{position:absolute;inset:0;width:100%;height:100%;border:0;border-radius:12px;background:#0a0a0a}</style>` +
    `<section class="vlv-tiktok" aria-label="${label}" data-vlv-tiktok-embed="1" data-vlv-tiktok-locale="${cs ? "cs" : "en"}" data-vlv-tiktok-playlist="${key}"><div class="vlv-tiktok-frame">` +
    `<iframe height="578" width="325" src="${first}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture; web-share" title="${title}" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe>` +
    `</div></section>` +
    `<script data-vlv-tiktok="1">(function(){var ids=${idsJson};if(ids.length<2)return;var i=0;var frame=document.querySelector('[data-vlv-tiktok-embed="1"] iframe');if(!frame)return;function src(id,auto){return "https://www.tiktok.com/player/v1/"+id+"?embed_from=webapp_share&music_info=1&description=1&autoplay="+(auto?"1":"0")+"&muted=1&rel=0&loop=0";}window.addEventListener("message",function(ev){if(ev.origin!=="https://www.tiktok.com")return;var d=ev.data;if(!d||!d["x-tiktok-player"]||d.type!=="onStateChange"||d.value!==0)return;i=(i+1)%ids.length;frame.src=src(ids[i],true);});})();</script>`
  );
}

function patch(file, locale) {
  let html = fs.readFileSync(file, "utf8");
  html = html.replace(/<style data-vlv-tiktok="1">[\s\S]*?<\/style>/g, "");
  html = html.replace(/<script data-vlv-tiktok="1">[\s\S]*?<\/script>/g, "");
  html = html.replace(/<section class="vlv-tiktok"[\s\S]*?<\/section>/g, "");

  const markup = embed(locale);
  const needle = '</header><section class="vlv-spread"';
  if (html.includes(needle)) {
    html = html.replace(needle, `</header>${markup}<section class="vlv-spread"`);
  } else {
    const heroAt = html.indexOf('class="vlv-hero"');
    if (heroAt < 0) throw new Error(`no vlv-hero in ${file}`);
    const close = html.indexOf("</header>", heroAt);
    if (close < 0) throw new Error(`no hero close in ${file}`);
    html = html.slice(0, close + "</header>".length) + markup + html.slice(close + "</header>".length);
  }

  // Scrub RSC/payload leftovers so MagAZINE flight JSON matches the locale embed.
  const ids = postIdsFor(locale);
  html = html.replace(
    /https:\/\/www\.tiktok\.com\/player\/v1\/\d+/g,
    `https://www.tiktok.com/player/v1/${ids[0]}`
  );
  if (isCs(locale)) {
    for (const enId of IDS_EN) {
      if (enId !== ids[0]) html = html.split(enId).join(ids[0]);
    }
  } else {
    for (const csId of IDS_CS) {
      if (csId && csId !== ids[0]) html = html.split(csId).join(ids[0]);
    }
  }

  if (!html.includes('data-vlv-tiktok-embed="1"')) throw new Error(`inject failed ${file}`);
  if (!html.includes("autoplay=1") || !html.includes("muted=1") || !html.includes('loading="lazy"')) {
    throw new Error(`missing autoplay/muted/lazy in ${file}`);
  }
  if (!html.includes("rel=0")) {
    throw new Error(`missing rel=0 in ${file}`);
  }
  if (ids.length >= 2 && !html.includes("onStateChange")) {
    throw new Error(`missing playlist advance wiring in ${file}`);
  }
  if (!html.includes(`player/v1/${ids[0]}`)) {
    throw new Error(`missing primary TikTok id ${ids[0]} in ${file}`);
  }
  const expectedKey = playlistKey(locale);
  if (!html.includes(`data-vlv-tiktok-playlist="${expectedKey}"`)) {
    throw new Error(`missing playlist key ${expectedKey} in ${file}`);
  }
  if (isCs(locale)) {
    if (!html.includes("ViaLongeVita na TikToku") || !html.includes("Vědecky podložené zdraví")) {
      throw new Error(`missing Czech chrome/title in ${file}`);
    }
    if (!html.includes('data-vlv-tiktok-locale="cs"')) {
      throw new Error(`missing cs locale attr in ${file}`);
    }
    for (const enId of IDS_EN) {
      if (enId !== ids[0] && html.includes(enId)) {
        throw new Error(`EN TikTok id ${enId} leaked into CS shell ${file}`);
      }
    }
  } else if (!html.includes('data-vlv-tiktok-locale="en"') || !html.includes("ViaLongeVita on TikTok")) {
    throw new Error(`missing English chrome in ${file}`);
  } else {
    for (const csId of IDS_CS) {
      if (csId && html.includes(csId)) {
        throw new Error(`CS TikTok id leaked into EN shell ${file}`);
      }
    }
  }
  fs.writeFileSync(file, html);
  console.log("patched", path.relative(process.cwd(), file), fs.statSync(file).size, `playlist=${expectedKey}`);
}

const root = process.cwd();
const files = [
  ["public/_vlv/cs.html", "cs"],
  ["public/_vlv/en.html", "en"],
  [".open-next/assets/_vlv/cs.html", "cs"],
  [".open-next/assets/_vlv/en.html", "en"],
];

for (const [rel, locale] of files) {
  const full = path.resolve(root, rel);
  if (!fs.existsSync(full)) {
    console.warn("skip missing", rel);
    continue;
  }
  patch(full, locale);
}
