/**
 * Build static CS/EN article listing shells for vialongevita-static.
 * Pay serves /cs/clanky and /en/articles from these via STATIC.
 *
 * Usage: node scripts/build-vlv-article-listings.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function clean(s) {
  return String(s || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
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
  const html = fs.readFileSync(homePath, "utf8");
  const byHref = new Map();

  function upsert(href, title, extra = {}) {
    href = href.replace(/^https:\/\/vialongevita\.com/, "").split("?")[0];
    if (!href.includes(`/${locale}/`)) return;
    title = clean(title)
      .replace(/^Číst článek:\s*/i, "")
      .replace(/^Read article:\s*/i, "")
      .replace(/^\d{1,2}\s+/, "");
    if (!title || title.length < 12) return;
    if (/^ViaLongeVita$/i.test(title) || /^In this issue$/i.test(title) || /^Titulní/i.test(title)) return;
    const prev = byHref.get(href);
    const score = (t) => (/[áčďéěíňóřšťúůýžÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ:]/.test(t) ? 2 : 0) + Math.min(t.length, 80) / 80;
    const next = {
      href,
      title: title.slice(0, 160),
      img: extra.img || prev?.img || "",
      excerpt: extra.excerpt || prev?.excerpt || "",
    };
    if (!prev || score(next.title) >= score(prev.title)) byHref.set(href, next);
  }

  // TOC rows: <a href="..."><span>01</span><span>Title</span></a>
  const reToc =
    /<a[^>]+href="((?:https:\/\/vialongevita\.com)?\/(?:cs|en)\/(?:article|clanek)\/[^"#?]+)[^"]*"[^>]*>\s*<span>[^<]*<\/span>\s*<span>([\s\S]*?)<\/span>\s*<\/a>/gi;
  let m;
  while ((m = reToc.exec(html))) upsert(m[1], m[2]);

  // Generic anchors with nested title-ish markup
  const reCard =
    /<a[^>]+href="((?:https:\/\/vialongevita\.com)?\/(?:cs|en)\/(?:article|clanek)\/[^"#?]+)[^"]*"[^>]*>([\s\S]*?)<\/a>/gi;
  while ((m = reCard.exec(html))) {
    const block = m[2];
    const title =
      clean((block.match(/<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/i) || [])[1]) ||
      clean((block.match(/<span>([^<]{12,160})<\/span>\s*<\/a>/i) || [])[1]) ||
      clean((block.match(/aria-label="([^"]+)"/i) || [])[1]) ||
      "";
    const img =
      (block.match(/src="(\/_next\/image\?url=[^"]+)"/i) ||
        block.match(/src="([^"]+\.(?:jpg|jpeg|png|webp)[^"]*)"/i) ||
        [])[1] || "";
    const excerpt = clean((block.match(/<p[^>]*>([\s\S]*?)<\/p>/i) || [])[1]).slice(0, 200);
    upsert(m[1], title, { img, excerpt });
  }

  // Nearby heading before a link
  const reH =
    /<h[23][^>]*>([\s\S]*?)<\/h[23]>[\s\S]{0,900}?href="((?:https:\/\/vialongevita\.com)?\/(?:cs|en)\/(?:article|clanek)\/[^"#?]+)/gi;
  while ((m = reH.exec(html))) upsert(m[2], m[1]);

  // Last resort: slug title for any remaining href
  const reHref = /href="((?:https:\/\/vialongevita\.com)?\/(?:cs|en)\/(?:article|clanek)\/[^"#?]+)/gi;
  while ((m = reHref.exec(html))) {
    let href = m[1].replace(/^https:\/\/vialongevita\.com/, "").split("?")[0];
    if (!href.includes(`/${locale}/`) || byHref.has(href)) continue;
    upsert(href, titleFromSlug(href));
  }

  return [...byHref.values()].filter((it) => it.title && it.title.length >= 12);
}

function esc(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildPage(locale, items) {
  const cs = locale === "cs";
  const lang = cs ? "cs" : "en";
  const home = `/${lang}/vialongevita`;
  const title = cs ? "Články | ViaLongeVita" : "Articles | ViaLongeVita";
  const h1 = cs ? "Články a odborné protokoly" : "Issue articles";
  const lead = cs
    ? "Vybrané texty z aktuálního čísla ViaLongeVita. Otevřete článek — úvod je volný, celé texty odemyká předplatné."
    : "Selected pieces from the current ViaLongeVita issue. Open an article — the lead is free; full text opens with a subscription.";
  const cta = cs ? "Otevřít" : "Open";
  const empty = cs ? "Zatím tu nejsou karty článků." : "No article cards yet.";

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

  const header = `<header class="vlv-site-header" data-vlv-chrome="1"><div class="vlv-brandbar"><a href="${home}" class="vlv-wordmark" aria-label="ViaLongeVita"><svg viewBox="0 0 32 32" aria-hidden="true" width="32" height="32"><circle cx="16" cy="16" r="14" fill="#c9a227"></circle><path d="M8 17h4l2-5 3 10 2-5h5" fill="none" stroke="#070d18" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"></path></svg><span><strong>ViaLongeVita</strong><small>vialongevita.com</small></span></a></div><nav aria-label="ViaLongeVita"><a href="${home}">${cs ? "Časopis" : "Magazine"}</a><a href="${home}/protokoly">${cs ? "Domácí cvičení a protokoly" : "Home exercise & protocols"}</a><a href="/${lang}/clanky" class="is-active">${cs ? "Články" : "Articles"}</a><a href="/${lang}/predplatne">${cs ? "Předplatné" : "Subscribe"}</a><a href="/${lang}/partneri">${cs ? "Tržiště" : "Market"}</a><a href="/${lang}">${cs ? "Číslo" : "Issue"}</a></nav></header>`;

  // EN listing canonical is /en/articles
  const listHref = cs ? `/${lang}/clanky` : `/${lang}/articles`;
  const headerFixed = header.replace(`/${lang}/clanky`, listHref);

  const footer = `<footer class="vlv-site-footer" data-vlv-footer="1"><p class="vlv-footer-brand">ViaLongeVita</p><p class="vlv-domain"><a href="https://vialongevita.com/${lang}">vialongevita.com</a></p><p class="vlv-social"><a href="https://www.tiktok.com/tag/vialongevita">TikTok #vialongevita</a> · <a href="https://www.tiktok.com/@vialongevita">@vialongevita</a></p><nav aria-label="${cs ? "Vydavatel a právo" : "Publisher & legal"}"><a href="${home}">${cs ? "Časopis" : "Magazine"}</a><a href="/${lang}/privacy">${cs ? "Ochrana soukromí" : "Privacy"}</a><a href="/${lang}/terms">${cs ? "Obchodní podmínky" : "Terms"}</a><a href="/${lang}/inzerce">${cs ? "Inzerce" : "Advertise"}</a><a href="/${lang}/${cs ? "partneri" : "partners"}">${cs ? "Tržiště pro firmy" : "Partner market"}</a><a href="/${lang}/predplatne">${cs ? "Předplatné" : "Subscribe"}</a></nav><p class="vlv-fine">${cs ? "Vydává ViaLongeVita na vialongevita.com. Texty jsou vzdělávací a nenahrazují vyšetření lékařem." : "Published by ViaLongeVita on vialongevita.com. Educational content — not a substitute for medical advice."}</p><p class="vlv-fine">Al Synaptica Research Institute s.r.o., IČO 06024963 · <a href="mailto:info@vialongevita.com">info@vialongevita.com</a></p></footer>`;

  const css = `.vlv-site-header{position:sticky;top:0;z-index:40;display:flex;flex-direction:column;gap:.65rem;padding:.7rem 1.25rem;border-bottom:1px solid rgba(176,141,62,.45);background:#070d18;color:#f6f1e7}
.vlv-brandbar{display:flex;align-items:center}
.vlv-wordmark{display:inline-flex;align-items:center;gap:.65rem;text-decoration:none;color:inherit}
.vlv-wordmark span{display:flex;flex-direction:column;line-height:1.15}
.vlv-wordmark strong{font:700 1rem/1.1 Georgia,"Times New Roman",serif}
.vlv-wordmark small{font:.68rem/1.2 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;opacity:.78}
.vlv-site-header nav{display:flex;flex-wrap:wrap;gap:.65rem 1rem}
.vlv-site-header nav a{color:inherit;text-decoration:none;letter-spacing:.06em;text-transform:uppercase;font-size:.72rem;font-family:system-ui,sans-serif}
.vlv-site-header nav a.is-active{color:#d7b45a;text-decoration:underline;text-underline-offset:.2em}
.vlv-site-footer{margin-top:2.5rem;padding:1.75rem 1.25rem 2.75rem;border-top:1px solid rgba(28,20,12,.14);background:#f3ecdf;color:#5c4a32;font:0.9rem/1.45 system-ui,sans-serif}
.vlv-site-footer a{color:#8a6a2f}
.vlv-footer-brand{margin:0 0 .35rem;font:700 1.05rem/1.2 Georgia,"Times New Roman",serif;color:#1c140c}
.vlv-domain,.vlv-social{margin:0 0 .5rem}
.vlv-site-footer nav{display:flex;flex-wrap:wrap;gap:.55rem 1rem;margin:0 0 1rem}
.vlv-fine{margin:.35rem 0 0;font-size:.8rem;opacity:.92}
body{margin:0;font:18px/1.55 Georgia,"Times New Roman",serif;background:#f6f1e7;color:#1c140c}
.vlv-list-main{max-width:52rem;margin:0 auto;padding:2rem 1.25rem 1rem}
.vlv-list-kicker{margin:0 0 .35rem;letter-spacing:.08em;text-transform:uppercase;font:600 .72rem/1.2 system-ui,sans-serif;color:#8a6a2f}
.vlv-list-main h1{margin:0 0 .65rem;font:700 clamp(1.7rem,4vw,2.35rem)/1.15 Georgia,serif}
.vlv-list-lead{margin:0 0 1.5rem;max-width:40rem;color:#5c4a32;font-size:1.02rem}
.vlv-list-grid{display:grid;gap:1rem}
@media(min-width:720px){.vlv-list-grid{grid-template-columns:1fr 1fr;gap:1.15rem}}
.vlv-list-card{background:#fffdf8;border:1px solid rgba(28,20,12,.1);border-radius:0}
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
    ? `<p class="vlv-list-more"><a href="/${lang}">Aktuální číslo</a> · <a href="/${lang}/predplatne">Předplatné</a> · <a href="${home}/protokoly">Domácí cvičení a protokoly</a></p>`
    : `<p class="vlv-list-more"><a href="/${lang}">Current issue</a> · <a href="/${lang}/predplatne">Subscribe</a> · <a href="${home}/protokoly">Guide</a></p>`;

  return `<!doctype html>
<html lang="${lang}" data-site="vialongevita">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${esc(title)}</title>
<meta name="application-name" content="ViaLongeVita"/>
<meta name="description" content="${esc(lead)}"/>
<link rel="canonical" href="https://vialongevita.com${listHref}"/>
<meta name="vlv-qa" content="article-listing-2026-12-05"/>
<link rel="stylesheet" href="/_next/static/css/7b3791d78076c020.css"/>
<style id="data-vlv-article-chrome">${css}</style>
</head>
<body>
${headerFixed}
<main class="vlv-list-main">
<p class="vlv-list-kicker">ViaLongeVita</p>
<h1>${esc(h1)}</h1>
<p class="vlv-list-lead">${esc(lead)}</p>
<div class="vlv-list-grid" data-vlv-article-count="${items.length}">
${cards}
</div>
${more}
</main>
${footer}
</body>
</html>
`;
}

const csItems = extract(path.join(root, "cloudflare/vlv-static/public/_vlv/cs/index.html"), "cs");
const enItems = extract(path.join(root, "cloudflare/vlv-static/public/_vlv/en/index.html"), "en");

const targets = [
  ["cloudflare/vlv-static/public/_vlv/cs/clanky.html", "cs", csItems],
  ["cloudflare/vlv-static/public/_vlv/en/articles.html", "en", enItems],
  ["cloudflare/vlv-static/public/_vlv/en/clanky.html", "en", enItems],
  ["public/_vlv/cs/clanky.html", "cs", csItems],
  ["public/_vlv/en/articles.html", "en", enItems],
  ["public/_vlv/en/clanky.html", "en", enItems],
];

for (const [rel, locale, items] of targets) {
  const abs = path.join(root, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  const html = buildPage(locale, items);
  fs.writeFileSync(abs, html);
  console.log("wrote", rel, "cards", items.length, "bytes", html.length);
}

console.log(
  "sample CS:",
  csItems.slice(0, 3).map((i) => i.title)
);
console.log(
  "sample EN:",
  enItems.slice(0, 3).map((i) => i.title)
);
