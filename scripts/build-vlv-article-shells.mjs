/**
 * Build static locked article teaser shells for Free Workers when MAGAZINE 1101s.
 * Pay serves /{cs|en}/article/{slug} from /_vlv/{lang}/article-{slug}.html
 *
 * Usage: node scripts/build-vlv-article-shells.mjs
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
    .replace(/\s+/g, " ")
    .trim();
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
    .slice(0, 140);
}

function extract(file, locale) {
  if (!fs.existsSync(file)) return [];
  const html = fs.readFileSync(file, "utf8");
  const byHref = new Map();
  function upsert(href, title, extra = {}) {
    href = href.replace(/^https:\/\/vialongevita\.com/, "").split("?")[0];
    if (!href.includes(`/${locale}/article/`)) return;
    title = clean(title)
      .replace(/^Číst článek:\s*/i, "")
      .replace(/^Read article:\s*/i, "");
    if (!title || title.length < 8) title = titleFromSlug(href);
    const prev = byHref.get(href);
    const next = {
      href,
      slug: href.split("/").pop(),
      title: title.slice(0, 180),
      img: extra.img || prev?.img || "",
      excerpt: extra.excerpt || prev?.excerpt || "",
    };
    if (!prev || next.title.length >= (prev.title?.length || 0)) byHref.set(href, next);
  }
  const reCard =
    /<a[^>]+href="((?:https:\/\/vialongevita\.com)?\/(?:cs|en)\/article\/[^"#?]+)[^"]*"[^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = reCard.exec(html))) {
    const block = m[2];
    const title =
      clean((block.match(/<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/i) || [])[1]) ||
      clean((block.match(/aria-label="([^"]+)"/i) || [])[1]) ||
      "";
    const img = (block.match(/src="([^"]+\.(?:jpg|jpeg|png|webp)[^"]*)"/i) || [])[1] || "";
    const excerpt = clean((block.match(/<p[^>]*>([\s\S]*?)<\/p>/i) || [])[1]).slice(0, 280);
    upsert(m[1], title, { img, excerpt });
  }
  const reHref = /href="((?:https:\/\/vialongevita\.com)?\/(?:cs|en)\/article\/[^"#?]+)/gi;
  while ((m = reHref.exec(html))) {
    const href = m[1].replace(/^https:\/\/vialongevita\.com/, "").split("?")[0];
    if (!byHref.has(href)) upsert(href, titleFromSlug(href));
  }
  return [...byHref.values()];
}

function buildShell(locale, item) {
  const cs = locale === "cs";
  const lang = cs ? "cs" : "en";
  const home = `/${lang}/vialongevita`;
  const lead =
    item.excerpt ||
    (cs
      ? "Úvodní část článku je připravená. Celý text otevřete předplatným ViaLongeVita."
      : "The opening of this story is ready. Unlock the full text with a ViaLongeVita subscription.");
  const media = item.img
    ? `<div class="vlv-article-hero"><img src="${esc(item.img)}" alt="" width="960" height="540" loading="eager"/></div>`
    : "";
  const cta = cs
    ? `<aside class="vlv-continue"><p><strong>Pokračovat ve čtení</strong></p><p>Celý text a další články čísla otevře předplatné na vašem účtu.</p><p><a class="vlv-btn" href="/cs/predplatne">Předplatné</a> · <a href="/cs/clanky">Další články</a></p></aside>`
    : `<aside class="vlv-continue"><p><strong>Continue reading</strong></p><p>A subscription on your account opens the full story and the rest of the issue.</p><p><a class="vlv-btn" href="/en/predplatne">Subscribe</a> · <a href="/en/articles">More articles</a></p></aside>`;

  const css = `body{margin:0;font:18px/1.55 Georgia,"Times New Roman",serif;background:#f6f1e7;color:#1c140c}
.vlv-site-header{position:sticky;top:0;z-index:40;display:flex;flex-direction:column;gap:.65rem;padding:.7rem 1.25rem;border-bottom:1px solid rgba(176,141,62,.45);background:#070d18;color:#f6f1e7}
.vlv-brandbar{display:flex;align-items:center}
.vlv-wordmark{display:inline-flex;align-items:center;gap:.65rem;text-decoration:none;color:inherit}
.vlv-wordmark span{display:flex;flex-direction:column;line-height:1.15}
.vlv-wordmark strong{font:700 1rem/1.1 Georgia,serif}
.vlv-wordmark small{font:.68rem/1.2 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;opacity:.78}
.vlv-site-header nav{display:flex;flex-wrap:wrap;gap:.65rem 1rem}
.vlv-site-header nav a{color:inherit;text-decoration:none;letter-spacing:.06em;text-transform:uppercase;font-size:.72rem;font-family:system-ui,sans-serif}
.vlv-article-main{max-width:44rem;margin:0 auto;padding:2rem 1.25rem 1rem}
.vlv-kicker{margin:0 0 .35rem;letter-spacing:.08em;text-transform:uppercase;font:600 .72rem/1.2 system-ui,sans-serif;color:#8a6a2f}
.vlv-article-main h1{margin:0 0 .85rem;font:700 clamp(1.6rem,4vw,2.25rem)/1.15 Georgia,serif}
.vlv-article-lead{margin:0 0 1.25rem;color:#5c4a32;font-size:1.05rem}
.vlv-article-hero{margin:0 0 1.25rem;aspect-ratio:16/9;overflow:hidden;background:#e8e0d2}
.vlv-article-hero img{width:100%;height:100%;object-fit:cover;display:block}
.vlv-continue{margin:1.5rem 0;padding:1.15rem 1.2rem;border:1px solid rgba(28,20,12,.14);background:#fffdf8}
.vlv-continue p{margin:.35rem 0}
.vlv-btn{display:inline-block;margin-top:.35rem;padding:.55rem 1rem;background:#1c140c;color:#f6f1e7;text-decoration:none;font:600 .85rem/1 system-ui,sans-serif}
.vlv-site-footer{margin-top:2.5rem;padding:1.75rem 1.25rem 2.75rem;border-top:1px solid rgba(28,20,12,.14);background:#f3ecdf;color:#5c4a32;font:0.9rem/1.45 system-ui,sans-serif}
.vlv-site-footer a{color:#8a6a2f}`;

  const header = `<header class="vlv-site-header" data-vlv-chrome="1"><div class="vlv-brandbar"><a href="${home}" class="vlv-wordmark" aria-label="ViaLongeVita"><svg viewBox="0 0 32 32" aria-hidden="true" width="32" height="32"><circle cx="16" cy="16" r="14" fill="#c9a227"></circle><path d="M8 17h4l2-5 3 10 2-5h5" fill="none" stroke="#070d18" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"></path></svg><span><strong>ViaLongeVita</strong><small>vialongevita.com</small></span></a></div><nav aria-label="ViaLongeVita"><a href="${home}">${cs ? "Časopis" : "Magazine"}</a><a href="/${lang}/${cs ? "clanky" : "articles"}">${cs ? "Články" : "Articles"}</a><a href="/${lang}/predplatne">${cs ? "Předplatné" : "Subscribe"}</a><a href="${home}/protokoly">${cs ? "Domácí cvičení a protokoly" : "Home exercise & protocols"}</a></nav></header>`;
  const footer = `<footer class="vlv-site-footer" data-vlv-footer="1"><p class="vlv-footer-brand">ViaLongeVita</p><p><a href="https://vialongevita.com/${lang}">vialongevita.com</a></p><p class="vlv-fine">${cs ? "Vydává ViaLongeVita na vialongevita.com. Texty jsou vzdělávací a nenahrazují vyšetření lékařem." : "Published by ViaLongeVita on vialongevita.com. Educational content — not a substitute for medical advice."}</p></footer>`;

  return `<!doctype html>
<html lang="${lang}" data-site="vialongevita">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${esc(item.title)} | ViaLongeVita</title>
<meta name="description" content="${esc(lead)}"/>
<link rel="canonical" href="https://vialongevita.com${item.href}"/>
<meta name="vlv-qa" content="article-shell-2026-12-07"/>
<meta property="og:image" content="https://vialongevita.com${item.img || "/assets/vialongevita/og-default.png"}"/>
<style id="data-vlv-article-chrome">${css}</style>
</head>
<body>
${header}
<main class="vlv-article-main article-reading-page">
<p class="vlv-kicker">ViaLongeVita</p>
<h1>${esc(item.title)}</h1>
${media}
<p class="vlv-article-lead">${esc(lead)}</p>
${cta}
</main>
${footer}
</body>
</html>
`;
}

function merge(lists) {
  const map = new Map();
  for (const list of lists) {
    for (const it of list) {
      const prev = map.get(it.href);
      if (!prev || (it.title?.length || 0) >= (prev.title?.length || 0)) map.set(it.href, it);
    }
  }
  return [...map.values()];
}

const sources = {
  cs: [
    "cloudflare/vlv-static/public/_vlv/cs/clanky.html",
    "cloudflare/vlv-static/public/_vlv/cs/index.html",
    "cloudflare/vlv-static/public/_vlv/cs/rubrika-spanek.html",
    "cloudflare/vlv-static/public/_vlv/cs/rubrika-pohyb.html",
    "cloudflare/vlv-static/public/_vlv/cs/rubrika-jidlo.html",
    "cloudflare/vlv-static/public/_vlv/cs/rubrika-starnuti.html",
    "cloudflare/vlv-static/public/_vlv/cs/rubrika-prevence.html",
    "cloudflare/vlv-static/public/_vlv/cs/rubrika-aktuality.html",
  ],
  en: [
    "cloudflare/vlv-static/public/_vlv/en/articles.html",
    "cloudflare/vlv-static/public/_vlv/en/clanky.html",
    "cloudflare/vlv-static/public/_vlv/en/index.html",
    "cloudflare/vlv-static/public/_vlv/en/rubrika-spanek.html",
    "cloudflare/vlv-static/public/_vlv/en/rubrika-pohyb.html",
    "cloudflare/vlv-static/public/_vlv/en/rubrika-jidlo.html",
    "cloudflare/vlv-static/public/_vlv/en/rubrika-starnuti.html",
    "cloudflare/vlv-static/public/_vlv/en/rubrika-prevence.html",
    "cloudflare/vlv-static/public/_vlv/en/rubrika-aktuality.html",
  ],
};

const outRoots = [
  path.join(root, "cloudflare/vlv-static/public/_vlv"),
  path.join(root, "public/_vlv"),
];

const report = [];
for (const lang of ["cs", "en"]) {
  const items = merge(sources[lang].map((rel) => extract(path.join(root, rel), lang)));
  for (const item of items) {
    const html = buildShell(lang, item);
    for (const base of outRoots) {
      const flat = path.join(base, lang, `article-${item.slug}.html`);
      fs.mkdirSync(path.dirname(flat), { recursive: true });
      fs.writeFileSync(flat, html);
      const nested = path.join(base, lang, "article", `${item.slug}.html`);
      fs.mkdirSync(path.dirname(nested), { recursive: true });
      fs.writeFileSync(nested, html);
    }
    report.push({ lang, slug: item.slug, title: item.title, href: item.href });
    console.log("wrote", lang, item.slug.slice(0, 64), "←", item.title.slice(0, 50));
  }
}

fs.writeFileSync(path.join(root, "scripts/_article-shells-report.json"), JSON.stringify({ count: report.length, report }, null, 2));
console.log("done", report.length);
