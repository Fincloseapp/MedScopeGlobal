/**
 * Build flat rubrika desk shells for vialongevita-static / vialongevita-pay.
 * Pay serves /{cs|en}/rubrika/{slug} from /_vlv/{lang}/rubrika-{slug}.html
 *
 * Usage: node scripts/build-vlv-rubrika-shells.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const DESKS = [
  { slug: "spanek", cs: "Spánek", en: "Sleep", leadCs: "Texty o spánku, nočním režimu a tom, kdy už patří věc k lékaři.", leadEn: "Pieces on sleep, night rhythm, and when it belongs with a clinician." },
  { slug: "pohyb", cs: "Pohyb", en: "Movement", leadCs: "Síla, chůze, rovnováha — pohyb, který se dá udržet v běžném týdnu.", leadEn: "Strength, walking, balance — movement that fits a normal week." },
  { slug: "jidlo", cs: "Jídlo", en: "Food", leadCs: "Talíř bez extrémů: výživa, data a praktické volby v české kuchyni.", leadEn: "A plate without extremes: nutrition, data, and practical choices." },
  {
    slug: "vyziva",
    cs: "Výživa",
    en: "Nutrition",
    leadCs: "Vyvážená strava bez extrémů — středomořský talíř, data a praktické volby.",
    leadEn: "Balanced eating without extremes — Mediterranean plate, data, and practical choices.",
  },
  { slug: "starnuti", cs: "Zdravé stárnutí", en: "Healthy aging", leadCs: "Síla, paměť a návrat k plnému životu — stárnutí bez zbytečných mýtů.", leadEn: "Strength, memory, and coming back to full life — aging without myths." },
  { slug: "prevence", cs: "Prevence", en: "Prevention", leadCs: "Sezónní režim, pády, duševní pohoda — prevence, která drží zdravé roky.", leadEn: "Seasonal rhythm, falls, mental health — prevention that keeps healthy years." },
  { slug: "aktuality", cs: "Aktuality", en: "News", leadCs: "Rozhovory a aktuální texty z čísla ViaLongeVita.", leadEn: "Interviews and current pieces from the ViaLongeVita issue." },
];

/** Live remaps for evergreen lifestyle URLs that 404 on VLV. */
const HREF_REMAP = {
  "/cs/article/verejnost-zivotni-styl-2026-09-03-cs-spanek-rezim-hygiena":
    "/cs/article/vlv-spanek-nocni-astma-nove-moznosti-ale-zadne-zazraky",
  "/cs/article/verejnost-zivotni-styl-2026-09-03-cs-spanek-chrapani-smeny":
    "/cs/article/vlv-spanek-nocni-astma-nove-moznosti-ale-zadne-zazraky",
  "/cs/article/verejnost-zivotni-styl-2026-09-03-cs-pohyb-sila-rovnovaha-seniori":
    "/cs/article/verejnost-prevence-2026-09-10-pad-neni-nevyhnutelny-jak-si-seniori-v-cesku-udrzi-silu-a-rovnovahu",
  "/cs/article/verejnost-zivotni-styl-2026-09-03-cs-pohyb-chuze-sila":
    "/cs/article/verejnost-prevence-2026-09-07-sezonni-unava-na-podzim-svetlo-pohyb-a-dusevni-pohoda-prakticky-cesky-pruvodce",
  "/cs/article/verejnost-zivotni-styl-2026-09-03-cs-stres-odolnost-spanek":
    "/cs/article/verejnost-rozhovory-2026-09-10-kdyz-se-starsi-rodina-stara-o-dusevni-zdravi-rozhovor-s-pecovatelkou-a-aktualni-",
  "/cs/article/verejnost-zivotni-styl-2026-09-03-cs-glp1-odmena-alkohol":
    "/cs/article/verejnost-prevence-2026-09-07-sezonni-unava-na-podzim-svetlo-pohyb-a-dusevni-pohoda-prakticky-cesky-pruvodce",
};

const RULES = {
  spanek: [/spanek/, /sleep/, /astma/, /chrapan/, /apnoe/, /nocni/, /insomnia/, /hygien/],
  pohyb: [/pohyb/, /movement/, /chuze/, /walk/, /\bsila\b/, /strength/, /rovnovah/, /balance/, /pad-neni/, /bike/],
  jidlo: [/jidlo/, /food/, /who-nastroj/, /glp1/, /alkohol/, /odmena/],
  vyziva: [/vyziva/, /nutrition/, /talir/, /mediterranean/, /strava/, /jidlo/, /food/, /who-nastroj/],
  starnuti: [/starnuti/, /aging/, /senior/, /infarkt/, /dlouhovek/, /starsi/, /geriatr/, /pecovatel/],
  prevence: [/prevence/, /prevention/, /unava/, /sezonni/, /dusevni-pohoda/, /pad-neni/],
  aktuality: [/rozhovor/, /interview/, /aktualit/, /\bnews\b/, /pribeh/],
};

function clean(s) {
  return String(s || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function fold(s) {
  return String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function esc(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function titleFromSlug(href) {
  const slug = decodeURIComponent(href.split("/").pop() || "");
  return slug
    .replace(/^(verejnost|vlv)-[a-z0-9-]+-\d{4}-\d{2}-\d{2}-/i, "")
    .replace(/^(cs|en)-/i, "")
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .slice(0, 120);
}

function extract(homePath, locale) {
  if (!fs.existsSync(homePath)) return [];
  const html = fs.readFileSync(homePath, "utf8");
  const byHref = new Map();

  function upsert(href, title, extra = {}) {
    href = href.replace(/^https:\/\/vialongevita\.com/, "").split("?")[0];
    if (!href.includes(`/${locale}/`)) return;
    href = HREF_REMAP[href] || href;
    title = clean(title)
      .replace(/^Číst článek:\s*/i, "")
      .replace(/^Read article:\s*/i, "")
      .replace(/^\d{1,2}\s+/, "");
    if (!title || title.length < 8) title = titleFromSlug(href);
    if (/^ViaLongeVita$/i.test(title)) return;
    const prev = byHref.get(href);
    const next = {
      href,
      title: title.slice(0, 160),
      img: extra.img || prev?.img || "",
      excerpt: extra.excerpt || prev?.excerpt || "",
    };
    if (!prev || next.title.length >= (prev.title?.length || 0)) byHref.set(href, next);
  }

  const reCard =
    /<a[^>]+href="((?:https:\/\/vialongevita\.com)?\/(?:cs|en)\/(?:article|clanek)\/[^"#?]+)[^"]*"[^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = reCard.exec(html))) {
    const block = m[2];
    const title =
      clean((block.match(/<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/i) || [])[1]) ||
      clean((block.match(/aria-label="([^"]+)"/i) || [])[1]) ||
      "";
    const img =
      (block.match(/src="([^"]+\.(?:jpg|jpeg|png|webp)[^"]*)"/i) || [])[1] || "";
    const excerpt = clean((block.match(/<p[^>]*>([\s\S]*?)<\/p>/i) || [])[1]).slice(0, 200);
    upsert(m[1], title, { img, excerpt });
  }

  const reHref = /href="((?:https:\/\/vialongevita\.com)?\/(?:cs|en)\/(?:article|clanek)\/[^"#?]+)/gi;
  while ((m = reHref.exec(html))) {
    let href = m[1].replace(/^https:\/\/vialongevita\.com/, "").split("?")[0];
    if (!href.includes(`/${locale}/`) || byHref.has(href) || byHref.has(HREF_REMAP[href] || href)) continue;
    upsert(href, titleFromSlug(href));
  }

  return [...byHref.values()];
}

function desksFor(item) {
  const hay = fold(`${item.href} ${item.title} ${item.excerpt}`);
  const hit = [];
  for (const [slug, rules] of Object.entries(RULES)) {
    if (rules.some((re) => re.test(hay))) hit.push(slug);
  }
  // Aktuality also gets current-issue highlights that didn't match a stronger desk alone.
  if (!hit.length) hit.push("aktuality");
  return hit;
}

function buildPage(locale, desk, items, allDesks) {
  const cs = locale === "cs";
  const lang = cs ? "cs" : "en";
  const home = `/${lang}/vialongevita`;
  const title = `${cs ? desk.cs : desk.en} | ViaLongeVita`;
  const h1 = cs ? desk.cs : desk.en;
  const lead = cs ? desk.leadCs : desk.leadEn;
  const cta = cs ? "Otevřít" : "Open";
  const empty = cs ? "V této rubrice zatím nejsou karty z aktuálního čísla." : "No cards from the current issue in this desk yet.";
  const listHref = `/${lang}/rubrika/${desk.slug}`;

  const chips = allDesks
    .map((d) => {
      const label = cs ? d.cs : d.en;
      const href = `/${lang}/rubrika/${d.slug}`;
      const active = d.slug === desk.slug ? ' class="is-active"' : "";
      return `<li><a href="${href}"${active}>${esc(label)}</a></li>`;
    })
    .join("");

  const cards = items.length
    ? items
        .map((it) => {
          const media = it.img
            ? `<div class="vlv-list-media"><img src="${esc(it.img)}" alt="" loading="lazy" width="640" height="360"/></div>`
            : "";
          const ex = it.excerpt ? `<p class="vlv-list-excerpt">${esc(it.excerpt)}</p>` : "";
          return `<article class="vlv-list-card"><a href="${esc(it.href)}">${media}<div class="vlv-list-copy"><h2>${esc(it.title)}</h2>${ex}<span class="vlv-list-cta">${cta}</span></div></a></article>`;
        })
        .join("")
    : `<p class="vlv-list-empty">${empty}</p>`;

  const header = `<header class="vlv-site-header" data-vlv-chrome="1"><div class="vlv-brandbar"><a href="${home}" class="vlv-wordmark" aria-label="ViaLongeVita"><svg viewBox="0 0 32 32" aria-hidden="true" width="32" height="32"><circle cx="16" cy="16" r="14" fill="#c9a227"></circle><path d="M8 17h4l2-5 3 10 2-5h5" fill="none" stroke="#070d18" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"></path></svg><span><strong>ViaLongeVita</strong><small>vialongevita.com</small></span></a></div><nav aria-label="ViaLongeVita"><a href="${home}">${cs ? "Časopis" : "Magazine"}</a><a href="${home}/protokoly">${cs ? "Domácí cvičení a protokoly" : "Home exercise & protocols"}</a><a href="/${lang}/${cs ? "clanky" : "articles"}">${cs ? "Články" : "Articles"}</a><a href="/${lang}/predplatne">${cs ? "Předplatné" : "Subscribe"}</a><a href="/${lang}/partneri">${cs ? "Tržiště" : "Market"}</a></nav></header>`;

  const footer = `<footer class="vlv-site-footer" data-vlv-footer="1"><p class="vlv-footer-brand">ViaLongeVita</p><p class="vlv-domain"><a href="https://vialongevita.com/${lang}">vialongevita.com</a></p><nav aria-label="${cs ? "Vydavatel a právo" : "Publisher & legal"}"><a href="${home}">${cs ? "Časopis" : "Magazine"}</a><a href="/${lang}/privacy">${cs ? "Ochrana soukromí" : "Privacy"}</a><a href="/${lang}/terms">${cs ? "Obchodní podmínky" : "Terms"}</a><a href="/${lang}/inzerce">${cs ? "Inzerce" : "Advertise"}</a><a href="/${lang}/predplatne">${cs ? "Předplatné" : "Subscribe"}</a></nav><p class="vlv-fine">${cs ? "Vydává ViaLongeVita na vialongevita.com. Texty jsou vzdělávací a nenahrazují vyšetření lékařem." : "Published by ViaLongeVita on vialongevita.com. Educational content — not a substitute for medical advice."}</p></footer>`;

  const css = `.vlv-site-header{position:sticky;top:0;z-index:40;display:flex;flex-direction:column;gap:.65rem;padding:.7rem 1.25rem;border-bottom:1px solid rgba(176,141,62,.45);background:#070d18;color:#f6f1e7}
.vlv-brandbar{display:flex;align-items:center}
.vlv-wordmark{display:inline-flex;align-items:center;gap:.65rem;text-decoration:none;color:inherit}
.vlv-wordmark span{display:flex;flex-direction:column;line-height:1.15}
.vlv-wordmark strong{font:700 1rem/1.1 Georgia,"Times New Roman",serif}
.vlv-wordmark small{font:.68rem/1.2 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;opacity:.78}
.vlv-site-header nav{display:flex;flex-wrap:wrap;gap:.65rem 1rem}
.vlv-site-header nav a{color:inherit;text-decoration:none;letter-spacing:.06em;text-transform:uppercase;font-size:.72rem;font-family:system-ui,sans-serif}
.vlv-site-footer{margin-top:2.5rem;padding:1.75rem 1.25rem 2.75rem;border-top:1px solid rgba(28,20,12,.14);background:#f3ecdf;color:#5c4a32;font:0.9rem/1.45 system-ui,sans-serif}
.vlv-site-footer a{color:#8a6a2f}
.vlv-footer-brand{margin:0 0 .35rem;font:700 1.05rem/1.2 Georgia,"Times New Roman",serif;color:#1c140c}
.vlv-domain{margin:0 0 .5rem}
.vlv-site-footer nav{display:flex;flex-wrap:wrap;gap:.55rem 1rem;margin:0 0 1rem}
.vlv-fine{margin:.35rem 0 0;font-size:.8rem;opacity:.92}
body{margin:0;font:18px/1.55 Georgia,"Times New Roman",serif;background:#f6f1e7;color:#1c140c}
.vlv-list-main{max-width:52rem;margin:0 auto;padding:2rem 1.25rem 1rem}
.vlv-list-kicker{margin:0 0 .35rem;letter-spacing:.08em;text-transform:uppercase;font:600 .72rem/1.2 system-ui,sans-serif;color:#8a6a2f}
.vlv-list-main h1{margin:0 0 .65rem;font:700 clamp(1.7rem,4vw,2.35rem)/1.15 Georgia,serif}
.vlv-list-lead{margin:0 0 1.25rem;max-width:40rem;color:#5c4a32;font-size:1.02rem}
.vlv-desk-nav{list-style:none;margin:0 0 1.5rem;padding:0;display:flex;flex-wrap:wrap;gap:.55rem}
.vlv-desk-nav a{display:inline-block;padding:.45rem .85rem;border:1px solid rgba(28,20,12,.14);background:#fffdf8;color:#1c140c;text-decoration:none;font:600 .85rem/1.2 system-ui,sans-serif}
.vlv-desk-nav a.is-active{background:#1c140c;color:#f6f1e7;border-color:#1c140c}
.vlv-list-grid{display:grid;gap:1rem}
@media(min-width:720px){.vlv-list-grid{grid-template-columns:1fr 1fr;gap:1.15rem}}
.vlv-list-card{background:#fffdf8;border:1px solid rgba(28,20,12,.1)}
.vlv-list-card a{display:flex;flex-direction:column;height:100%;color:inherit;text-decoration:none}
.vlv-list-media{aspect-ratio:16/9;overflow:hidden;background:#e8e0d2}
.vlv-list-media img{width:100%;height:100%;object-fit:cover;display:block}
.vlv-list-copy{padding:1rem 1.05rem 1.15rem;display:flex;flex-direction:column;gap:.45rem;flex:1}
.vlv-list-copy h2{margin:0;font:700 1.15rem/1.3 Georgia,serif}
.vlv-list-excerpt{margin:0;color:#5c4a32;font-size:.95rem}
.vlv-list-cta{margin-top:auto;padding-top:.55rem;font:600 .78rem/1 system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#8a6a2f}
.vlv-list-empty{color:#5c4a32}
.vlv-list-more{margin:1.5rem 0 0;font-size:.95rem}
.vlv-list-more a{color:#8a6a2f}`;

  const more = cs
    ? `<p class="vlv-list-more"><a href="/${lang}">Aktuální číslo</a> · <a href="/${lang}/clanky">Všechny články</a> · <a href="/${lang}/predplatne">Předplatné</a></p>`
    : `<p class="vlv-list-more"><a href="/${lang}">Current issue</a> · <a href="/${lang}/articles">All articles</a> · <a href="/${lang}/predplatne">Subscribe</a></p>`;

  return `<!doctype html>
<html lang="${lang}" data-site="vialongevita">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${esc(title)}</title>
<meta name="application-name" content="ViaLongeVita"/>
<meta name="description" content="${esc(lead)}"/>
<link rel="canonical" href="https://vialongevita.com${listHref}"/>
<meta name="vlv-qa" content="rubrika-shell-2026-12-10"/>
<style id="data-vlv-article-chrome">${css}</style>
</head>
<body>
${header}
<main class="vlv-list-main">
<p class="vlv-list-kicker">${cs ? "Rubrika" : "Desk"}</p>
<h1>${esc(h1)}</h1>
<p class="vlv-list-lead">${esc(lead)}</p>
<nav aria-label="${cs ? "Rubriky" : "Desks"}"><ul class="vlv-desk-nav">${chips}</ul></nav>
<div class="vlv-list-grid" data-vlv-article-count="${items.length}" data-vlv-rubrika="${desk.slug}">
${cards}
</div>
${more}
</main>
${footer}
</body>
</html>
`;
}

function mergeItems(...lists) {
  const map = new Map();
  for (const list of lists) {
    for (const it of list) {
      const href = HREF_REMAP[it.href] || it.href;
      const prev = map.get(href);
      if (!prev || (it.title?.length || 0) >= (prev.title?.length || 0)) {
        map.set(href, { ...it, href });
      }
    }
  }
  return [...map.values()];
}

const csItems = mergeItems(
  extract(path.join(root, "cloudflare/vlv-static/public/_vlv/cs/index.html"), "cs"),
  extract(path.join(root, "cloudflare/vlv-static/public/_vlv/cs/clanky.html"), "cs"),
  extract(path.join(root, "cloudflare/vlv-static/public/_vlv/cs/vialongevita.html"), "cs")
);
const enItems = mergeItems(
  extract(path.join(root, "cloudflare/vlv-static/public/_vlv/en/index.html"), "en"),
  extract(path.join(root, "cloudflare/vlv-static/public/_vlv/en/articles.html"), "en"),
  extract(path.join(root, "cloudflare/vlv-static/public/_vlv/en/clanky.html"), "en"),
  extract(path.join(root, "cloudflare/vlv-static/public/_vlv/en/vialongevita.html"), "en")
);

const buckets = { cs: Object.fromEntries(DESKS.map((d) => [d.slug, []])), en: Object.fromEntries(DESKS.map((d) => [d.slug, []])) };
for (const [locale, items] of [
  ["cs", csItems],
  ["en", enItems],
]) {
  for (const it of items) {
    for (const slug of desksFor(it)) {
      buckets[locale][slug].push(it);
    }
  }
  // Dedup within desk by href
  for (const slug of Object.keys(buckets[locale])) {
    const seen = new Set();
    buckets[locale][slug] = buckets[locale][slug].filter((it) => {
      if (seen.has(it.href)) return false;
      seen.add(it.href);
      return true;
    });
  }
}

const outDirs = [
  path.join(root, "cloudflare/vlv-static/public/_vlv"),
  path.join(root, "public/_vlv"),
];

const report = [];
for (const base of outDirs) {
  for (const lang of ["cs", "en"]) {
    for (const desk of DESKS) {
      let items = buckets[lang][desk.slug];
      // Never ship an empty thematic desk when the issue has articles — fall back to full list.
      if (!items.length && buckets[lang].aktuality?.length) items = buckets[lang].aktuality;
      if (!items.length) items = lang === "cs" ? csItems : enItems;
      const html = buildPage(lang, desk, items, DESKS);
      const flat = path.join(base, lang, `rubrika-${desk.slug}.html`);
      fs.mkdirSync(path.dirname(flat), { recursive: true });
      fs.writeFileSync(flat, html);
      // Nested mirror for older fetch candidates
      const nested = path.join(base, lang, "rubrika", `${desk.slug}.html`);
      fs.mkdirSync(path.dirname(nested), { recursive: true });
      fs.writeFileSync(nested, html);
      report.push({ base: path.relative(root, flat), lang, slug: desk.slug, cards: items.length });
      console.log("wrote", path.relative(root, flat), "cards", items.length);
    }
  }
}

fs.writeFileSync(path.join(root, "scripts/_rubrika-shells-report.json"), JSON.stringify({ report, cs: csItems.length, en: enItems.length }, null, 2));
console.log("done csArticles", csItems.length, "enArticles", enItems.length);
