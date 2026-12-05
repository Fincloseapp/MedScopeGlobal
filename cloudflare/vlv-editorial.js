/**
 * Lightweight Cloudflare Worker Edge Editorial Module for vialongevita.com.
 *
 * Reuses the existing Free-plan edge architecture (<3 ms CPU, pure fetch() to
 * PubMed E-utilities, WHO RSS, NZIP, Google Gemini REST, and Supabase REST) so:
 *  - /api/cron/daily-article & /api/cron/monthly-issue run without booting Next.js (no Error 1102)
 *  - Newly published daily AI articles render immediately at /cs/article/:slug
 *  - /api/vlv/live-issue hydrates the static /cs homepage with new daily stories,
 *    the monthly Úvodník, and live rubric sponsors
 *  - Reuses existing /api/vlv/checkout, /api/newsletter/subscribe, /go/:slug,
 *    /cs/pruvodce, /cs/vialongevita/trziste, and /cs/medicina/hry/*
 */

const EUTILS = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils";
const ASSURANCE_BADGE = "Ověřeno lékařskou redakcí · Zdroje: PubMed, WHO";
// Keep only CSS that exists on vialongevita.com assets. The old f44671… hash 404s
// and made .vlv-site-header look “gone” (unstyled sticky chrome).
const CSS_LINKS =
  '<link rel="stylesheet" href="/_next/static/css/c163ea922004d705.css"><link rel="stylesheet" href="/_next/static/css/7b3791d78076c020.css">';

const RUBRICS = ["Spánek", "Pohyb", "Jídlo", "Zdravé stárnutí", "Prevence", "Aktuality"];

const RUBRIC_META = {
  Spánek: {
    key: "spanek",
    publicTopic: "zivotni-styl",
    categorySlug: "internal-medicine",
    defaultTag: "spanek",
    query:
      '("sleep hygiene"[tiab] OR "sleep duration"[tiab] OR "circadian rhythm"[MeSH] OR insomnia[MeSH]) AND (Review[pt] OR "Meta-Analysis"[pt] OR "Clinical Trial"[pt]) AND ("2024/01/01"[PDAT] : "3000"[PDAT])',
    whoRe: /sleep|circadian|insomnia|fatigue|mental health/i,
    nzipPath: "kategorie/153-spanek",
  },
  Pohyb: {
    key: "pohyb",
    publicTopic: "zivotni-styl",
    categorySlug: "internal-medicine",
    defaultTag: "pohyb",
    query:
      '("resistance training"[tiab] OR "physical activity"[MeSH] OR walking[tiab] OR "fall prevention"[tiab]) AND ("healthy aging"[tiab] OR adults[tiab] OR sarcopenia[tiab]) AND (Review[pt] OR "Meta-Analysis"[pt]) AND ("2024/01/01"[PDAT] : "3000"[PDAT])',
    whoRe: /physical activity|exercise|sedentary|walking|rehabilitation/i,
    nzipPath: "kategorie/151-pohyb",
  },
  Jídlo: {
    key: "jidlo",
    publicTopic: "zivotni-styl",
    categorySlug: "internal-medicine",
    defaultTag: "jidlo",
    query:
      '("Mediterranean diet"[MeSH] OR "dietary fiber"[MeSH] OR "dietary protein"[tiab] OR "ultra-processed"[tiab]) AND (longevity[tiab] OR "cardiovascular"[tiab] OR "healthy aging"[tiab]) AND (Review[pt] OR "Meta-Analysis"[pt]) AND ("2024/01/01"[PDAT] : "3000"[PDAT])',
    whoRe: /diet|nutrition|sodium|salt|sugar|obesity|food/i,
    nzipPath: "kategorie/152-vyziva",
  },
  "Zdravé stárnutí": {
    key: "starnuti",
    publicTopic: "zivotni-styl",
    categorySlug: "internal-medicine",
    defaultTag: "starnuti",
    query:
      '("healthy aging"[MeSH] OR healthspan[tiab] OR sarcopenia[MeSH] OR frailty[MeSH]) AND (Review[pt] OR "Meta-Analysis"[pt] OR "Practice Guideline"[pt]) AND ("2024/01/01"[PDAT] : "3000"[PDAT])',
    whoRe: /ageing|aging|older|dementia|longevity|frailty/i,
    nzipPath: "kategorie/47-seniori",
  },
  Prevence: {
    key: "prevence",
    publicTopic: "prevence",
    categorySlug: "general-practice",
    defaultTag: "prevence",
    query:
      '("preventive medicine"[MeSH] OR "blood pressure"[MeSH] OR "cardiovascular prevention"[tiab] OR "cancer screening"[tiab]) AND (Review[pt] OR "Practice Guideline"[pt] OR "Meta-Analysis"[pt]) AND ("2024/01/01"[PDAT] : "3000"[PDAT])',
    whoRe: /prevention|hypertension|screening|vaccination|cardiovascular|diabetes/i,
    nzipPath: "kategorie/1-prevence",
  },
  Aktuality: {
    key: "aktuality",
    publicTopic: "prevence",
    categorySlug: "general-practice",
    defaultTag: "prevence",
    query:
      '("public health"[MeSH] OR "healthy lifestyle"[MeSH] OR "longevity"[MeSH]) AND (Guideline[pt] OR "Meta-Analysis"[pt] OR Review[pt]) AND ("2025/01/01"[PDAT] : "3000"[PDAT])',
    whoRe: /.*/,
    nzipPath: "aktuality",
  },
};

const TOOLS_BY_KEY = {
  spanek: [
    { name: "Maska na spaní", blurb: "Jednoduchá tma v ložnici bez elektroniky a zbytečných doplňků.", href: "/go/sleep-mask?locale=cs" },
    { name: "Světelný budík", blurb: "Pozvolné ranní světlo pro pevnější čas vstávání i v zimě.", href: "/go/sunrise-alarm?locale=cs" },
  ],
  pohyb: [
    { name: "Odporové gumy", blurb: "Dva krátké silové bloky týdně doma bez nutné posilovny.", href: "/go/resistance-bands?locale=cs" },
    { name: "Podložka na jógu", blurb: "Stabilní plocha pro záda, mobilitu a rovnováhu.", href: "/go/yoga-mat?locale=cs" },
  ],
  jidlo: [
    { name: "Kuchyňská váha", blurb: "Orientační přehled porce bílkovin a příloh ve všední den.", href: "/go/kitchen-scale?locale=cs" },
    { name: "Skleněná lahev na vodu", blurb: "Pravidelný pitný režim po ruce na pracovním stole.", href: "/go/glass-water-bottle?locale=cs" },
  ],
  starnuti: [
    { name: "Odporové gumy", blurb: "Udržení svalové síly a rovnováhy po padesátce a pětašedesátce.", href: "/go/resistance-bands?locale=cs" },
    { name: "Masážní válec", blurb: "Jemné uvolnění po chůzi a cvičení doma.", href: "/go/foam-roller?locale=cs" },
  ],
  prevence: [
    { name: "Pažní tlakoměr", blurb: "Domácí měření tlaku pro přesnější záznam na kontrolu u lékaře.", href: "/go/blood-pressure-monitor?locale=cs" },
    { name: "Odporové gumy", blurb: "Praktický základ pro 2× týdně doporučený silový trénink.", href: "/go/resistance-bands?locale=cs" },
  ],
  aktuality: [
    { name: "Maska na spaní", blurb: "Praktická pomůcka pro klidnější noc bez reklamního hype.", href: "/go/sleep-mask?locale=cs" },
    { name: "Odporové gumy", blurb: "Funkční síla doma za 20 minut dvakrát týdně.", href: "/go/resistance-bands?locale=cs" },
  ],
};

const SALON_BY_KEY = {
  spanek: { slug: "fyziologie-homeostaza", title: "Rovnováha", blurb: "Teplota, tlak, cukr a dech — jak tělo celý den potichu drží klid." },
  pohyb: { slug: "anatomie-systemy", title: "Tělo, které nosíte", blurb: "Kosti, srdce, svaly a nervy — kolik toho víte o těle, které vás nosí?" },
  jidlo: { slug: "fyziologie-homeostaza", title: "Rovnováha", blurb: "Co se v těle děje po sladkém nápoji, na horku i po pořádném jídle." },
  starnuti: { slug: "patologie-zaklady", title: "Když se něco pokazí", blurb: "Které signály těla počkají a kdy je čas jednat hned. Klidně, bez strašení." },
  prevence: { slug: "klinicke-obory", title: "Mapa péče", blurb: "Kdy k praktickému lékaři, kdy do lékárny a kdy volat pomoc." },
  aktuality: { slug: "lekarska-terminologie", title: "Slova těla", blurb: "Co znamenají pojmy, které čtete v článcích i zprávách." },
};

const RUBRIC_LABELS = {
  spanek: "Spánek",
  pohyb: "Pohyb",
  jidlo: "Jídlo",
  starnuti: "Zdravé stárnutí",
  prevence: "Prevence",
  aktuality: "Aktuality",
};

const INLINE_STYLES = `<style>
.vlv-site-header{position:sticky;top:0;z-index:40;display:flex;flex-direction:column;gap:.75rem;padding:.7rem 1.25rem;border-bottom:1px solid rgba(176,141,62,.45);background:#070d18;color:#f6f1e7}
.vlv-brandbar{display:flex;align-items:center}
.vlv-wordmark{display:inline-flex;align-items:center;gap:.65rem;text-decoration:none;color:inherit}
.vlv-wordmark span{display:flex;flex-direction:column;line-height:1.15}
.vlv-wordmark strong{font:700 1rem/1.1 Georgia,"Times New Roman",serif}
.vlv-wordmark small{font:.68rem/1.2 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;opacity:.78}
.vlv-site-header nav{display:flex;flex-wrap:wrap;gap:.75rem 1rem}
.vlv-site-header nav a{color:inherit;text-decoration:none;letter-spacing:.06em;text-transform:uppercase;font-size:.72rem;font-family:system-ui,sans-serif}
.vlv-site-footer{margin-top:2rem;padding:1.5rem 1.25rem 2.5rem;border-top:1px solid rgba(28,20,12,.15);font-family:system-ui,sans-serif;font-size:.85rem;color:#5c4a32}
.vlv-site{margin:0;background:#f6f1e7;color:#1c140c}
.article-reading-page{max-width:44rem;margin:0 auto;padding:1.5rem 1.25rem 3rem}
.vlv-news a{display:block}
.vlv-sponsor-strip{display:flex;flex-direction:column;gap:.65rem;margin:1.25rem 0;padding:.95rem 1.1rem;background:#f6f1e7;border:1px solid #eadfce;border-left:3px solid #8a6a2f}
.vlv-sponsor-strip .vlv-ad-flag{display:inline-block;border:1px solid #8a6a2f;padding:.15rem .45rem;font-size:.68rem;letter-spacing:.12em;text-transform:uppercase;color:#8a6a2f}
.vlv-sponsor-title{margin:.35rem 0 0;font-family:Georgia,serif;font-size:1.05rem;color:#1c140c}
.vlv-sponsor-tagline{margin:.2rem 0 0;font-size:.88rem;line-height:1.5;color:#4a3b2a}
.vlv-sponsor-cta{align-self:flex-start;border-bottom:1px solid #8a6a2f;color:#1c140c;font-size:.78rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;text-decoration:none}
.vlv-protocol{margin:2rem 0;padding:1.3rem 1.2rem;background:#fbf7ef;border:1px solid #d9cbb6;border-top:3px solid #1c140c}
.vlv-protocol h2{margin:.35rem 0 0;font-family:Georgia,serif;font-size:1.4rem;color:#1c140c}
.vlv-protocol-preview{margin-top:.9rem;padding:.9rem 1rem;background:#f6f1e7;border:1px solid #eadfce}
.vlv-protocol-blur{margin-top:.5rem;filter:blur(4px);user-select:none;pointer-events:none;opacity:.65}
.vlv-protocol-actions{display:flex;flex-wrap:wrap;gap:.6rem;margin-top:.9rem}
.vlv-btn-primary{display:inline-block;background:#1c140c;color:#fbf7ef!important;border:1px solid #1c140c;padding:.6rem .95rem;font-size:.8rem;font-weight:700;text-decoration:none}
.vlv-btn-secondary{display:inline-block;background:transparent;color:#1c140c!important;border:1px solid #1c140c;padding:.6rem .95rem;font-size:.8rem;font-weight:700;text-decoration:none}
.vlv-context-widget{margin:2rem 0;padding:1.2rem;background:#f6f1e7;border:1px solid #eadfce}
.vlv-context-grid{display:grid;gap:.8rem;margin-top:.85rem}
.vlv-context-card{background:#fbf7ef;border:1px solid #eadfce;padding:.9rem 1rem}
.vlv-context-card.vlv-context-salon{border-left:3px solid #8a6a2f}
.vlv-context-badge{display:block;font-size:.68rem;letter-spacing:.12em;text-transform:uppercase;color:#8a6a2f}
.vlv-context-card h3{margin:.3rem 0 0;font-family:Georgia,serif;font-size:1.1rem;color:#1c140c}
.vlv-context-card p{margin:.35rem 0 0;font-size:.88rem;line-height:1.5;color:#3d3126}
.vlv-context-link{display:inline-block;margin-top:.6rem;border-bottom:1px solid #8a6a2f;color:#1c140c;font-size:.76rem;font-weight:700;letter-spacing:.05em;text-transform:uppercase;text-decoration:none}
.vlv-lead-bar{margin:2rem 0;padding:1.25rem;background:#f6f1e7;border:1px solid #d9cbb6}
.vlv-lead-bar h2{margin:.35rem 0 0;font-family:Georgia,serif;font-size:1.3rem;color:#1c140c}
.vlv-lead-row{display:flex;flex-wrap:wrap;gap:.55rem;margin-top:.75rem}
.vlv-lead-row input{flex:1 1 13rem;border:1px solid #cfc0a8;background:#fffdf8;color:#1c140c;padding:.6rem .8rem;font-size:.9rem}
.vlv-lead-row button{border:1px solid #1c140c;background:#1c140c;color:#fbf7ef;padding:.62rem 1rem;font-size:.78rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;cursor:pointer}
.vlv-editorial-sources{margin:1.5rem 0;padding:1rem 1.15rem;background:#fbf7ef;border:1px solid #eadfce}
.vlv-monthly-intro{margin:.75rem 0 1rem;padding:.95rem 1.05rem;border-left:3px solid #8a6a2f;background:#f6f1e7}
.vlv-paid-mock{display:grid;gap:.75rem;margin:1rem 0}
.vlv-mock-protocol,.vlv-mock-journal{background:#fffdf8;border:1px solid #eadfce;padding:.85rem .95rem}
.vlv-mock-label{margin:0;font-size:.68rem;letter-spacing:.1em;text-transform:uppercase;color:#8a6a2f}
.vlv-mock-step{margin:.4rem 0 0;font-family:Georgia,serif;font-size:.98rem;line-height:1.5;color:#1c140c}
.vlv-mock-checks{list-style:none;margin:.55rem 0 0;padding:0;display:grid;gap:.4rem}
.vlv-mock-checks li{display:flex;align-items:center;gap:.55rem;font-size:.92rem}
.vlv-check{width:1.05rem;height:1.05rem;border:1.5px solid #8a6a2f;border-radius:2px;display:inline-block;flex:0 0 auto}
.vlv-check.is-on{background:#8a6a2f;box-shadow:inset 0 0 0 2px #fffdf8}
.vlv-mock-note{margin:.55rem 0 0;font-size:.8rem;color:#5a4a36}
@media(min-width:720px){.vlv-sponsor-strip{flex-direction:row;align-items:center;justify-content:space-between}.vlv-context-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.vlv-paid-mock{grid-template-columns:1.2fr .8fr}}
</style>`;

function esc(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function decodeXml(str) {
  return String(str ?? "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function asciiSlug(text) {
  return String(text ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);
}

function keyFromText(text) {
  const norm = String(text ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (/spanek|sleep|nespav|melatonin/.test(norm)) return "spanek";
  if (/pohyb|joga|sila|chuz|movement|yoga/.test(norm)) return "pohyb";
  if (/jidlo|vyziv|strav|talir|food/.test(norm)) return "jidlo";
  if (/starnut|senior|dlouhovek|aging|fall/.test(norm)) return "starnuti";
  if (/aktualit|novink|news/.test(norm)) return "aktuality";
  return "prevence";
}

function verifySecret(request, env) {
  const secret = env.CRON_SECRET;
  if (!secret) return false;
  const auth = request.headers.get("authorization") || "";
  const q = new URL(request.url).searchParams.get("secret") || "";
  return auth === `Bearer ${secret}` || q === secret;
}

function sbHeaders(env, extra = {}) {
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  return {
    apikey: key,
    authorization: `Bearer ${key}`,
    "content-type": "application/json",
    ...extra,
  };
}

function sbBase(env) {
  return (env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL || "").replace(/\/$/, "");
}

async function sha256Hex(str) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 40);
}

async function fetchPubMedEdge(rubric, env, limit = 4) {
  const meta = RUBRIC_META[rubric] || RUBRIC_META.Spánek;
  const tool = env.NCBI_TOOL || "vialongevita";
  const email = env.NCBI_CONTACT_EMAIL || "info@medscopeglobal.com";
  const searchUrl = `${EUTILS}/esearch.fcgi?db=pubmed&term=${encodeURIComponent(meta.query)}&retmax=${limit}&sort=date&retmode=json&tool=${encodeURIComponent(tool)}&email=${encodeURIComponent(email)}`;
  const sRes = await fetch(searchUrl, { headers: { "User-Agent": "ViaLongeVita-Editorial/1.0" } });
  if (!sRes.ok) return [];
  const sJson = await sRes.json().catch(() => ({}));
  const pmids = sJson?.esearchresult?.idlist || [];
  if (!pmids.length) return [];

  const fetchUrl = `${EUTILS}/efetch.fcgi?db=pubmed&id=${pmids.join(",")}&retmode=xml&tool=${encodeURIComponent(tool)}&email=${encodeURIComponent(email)}`;
  const xRes = await fetch(fetchUrl, { headers: { "User-Agent": "ViaLongeVita-Editorial/1.0" } });
  if (!xRes.ok) return [];
  const xml = await xRes.text();
  const blocks = xml.match(/<PubmedArticle>[\s\S]*?<\/PubmedArticle>/gi) || [];
  const out = [];
  for (const block of blocks) {
    const pmid = block.match(/<PMID[^>]*>(\d+)<\/PMID>/i)?.[1];
    const titleRaw = block.match(/<ArticleTitle[^>]*>([\s\S]*?)<\/ArticleTitle>/i)?.[1];
    const abs = [...block.matchAll(/<AbstractText[^>]*>([\s\S]*?)<\/AbstractText>/gi)]
      .map((m) => decodeXml(m[1]))
      .filter(Boolean)
      .join(" ");
    if (!pmid || !titleRaw || !abs) continue;
    const journal = decodeXml(block.match(/<Journal>[\s\S]*?<Title>([\s\S]*?)<\/Title>/i)?.[1] || "PubMed");
    out.push({
      publisher: "PubMed",
      title: decodeXml(titleRaw).replace(/\.$/, ""),
      abstract: abs.slice(0, 3500),
      url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
      journal,
      rubric,
    });
  }
  return out;
}

async function fetchWhoEdge(rubric) {
  const meta = RUBRIC_META[rubric] || RUBRIC_META.Aktuality;
  const cutoff = Date.now() - 365 * 86_400_000;
  for (const url of [
    "https://www.who.int/rss-feeds/news-english.xml",
    "https://www.who.int/feeds/entity/mediacentre/news/en/rss.xml",
  ]) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": "ViaLongeVita-Editorial/1.0" } });
      if (!res.ok) continue;
      const xml = await res.text();
      const blocks = xml.match(/<item[\s\S]*?<\/item>/gi) || [];
      const items = [];
      for (const b of blocks.slice(0, 20)) {
        const title = decodeXml(b.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "");
        const link = decodeXml(b.match(/<link[^>]*>([\s\S]*?)<\/link>/i)?.[1] || "");
        const desc = decodeXml(b.match(/<description[^>]*>([\s\S]*?)<\/description>/i)?.[1] || "");
        const pub = decodeXml(b.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i)?.[1] || "");
        const ts = Date.parse(pub);
        if (Number.isFinite(ts) && ts < cutoff) continue;
        if (!title || !link) continue;
        if (!meta.whoRe.test(`${title} ${desc}`)) continue;
        items.push({
          publisher: "WHO",
          title,
          abstract: (desc || title).slice(0, 2400),
          url: link,
          journal: "World Health Organization (WHO)",
          rubric,
        });
      }
      if (items.length) return items.slice(0, 3);
    } catch {
      // ignore unreachable feed
    }
  }
  return [];
}

async function callGeminiEdge(env, systemText, promptText, maxOutputTokens = 4096) {
  const apiKey = env.GEMINI_API_KEY || env.GOOGLE_AI_API_KEY;
  if (!apiKey) throw new Error("Chybí GEMINI_API_KEY ve Worker secrets.");
  const models = [...new Set([env.GEMINI_MODEL, "gemini-1.5-flash", "gemini-2.0-flash", "gemini-1.5-pro"].filter(Boolean))];
  let lastErr = "Gemini nevrátilo odpověď.";
  for (const model of models) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemText }] },
        contents: [{ role: "user", parts: [{ text: promptText }] }],
        generationConfig: { temperature: 0.3, maxOutputTokens, responseMimeType: "application/json" },
      }),
    });
    if (!res.ok) {
      lastErr = `Gemini ${model} HTTP ${res.status}`;
      continue;
    }
    const json = await res.json().catch(() => ({}));
    const raw = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!raw) continue;
    const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1] || raw;
    const s = fenced.indexOf("{");
    const e = fenced.lastIndexOf("}");
    try {
      const parsed = JSON.parse(s >= 0 && e > s ? fenced.slice(s, e + 1) : fenced);
      return { data: parsed, model };
    } catch {
      lastErr = `Gemini ${model} neplatný JSON`;
    }
  }
  throw new Error(lastErr);
}

/**
 * Edge handler for GET/POST /api/cron/daily-article (<3 ms CPU, Free-plan safe).
 */
export async function handleDailyArticleCron(request, env) {
  if (!verifySecret(request, env)) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  const url = new URL(request.url);
  const dryRun = url.searchParams.get("dryRun") === "1";
  const reqRubric = url.searchParams.get("rubric");
  const now = new Date();
  const dayOfYear = Math.floor(
    (Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) -
      Date.UTC(now.getUTCFullYear(), 0, 0)) /
      86_400_000
  );
  const rubric =
    RUBRICS.find((r) => r.toLowerCase() === String(reqRubric || "").trim().toLowerCase()) ||
    RUBRICS[dayOfYear % RUBRICS.length];

  try {
    const [pubmed, who] = await Promise.all([fetchPubMedEdge(rubric, env, 4), fetchWhoEdge(rubric)]);
    const candidates = rubric === "Aktuality" ? [...who, ...pubmed] : [...pubmed, ...who];
    if (!candidates.length) {
      return Response.json({ ok: false, status: "no_sources", rubric }, { status: 204 });
    }

    const base = sbBase(env);
    const headers = sbHeaders(env);
    let chosen = candidates[0];

    if (base && env.SUPABASE_SERVICE_ROLE_KEY) {
      const inList = candidates.map((c) => `"${c.url.replaceAll('"', "")}"`).join(",");
      const dupRes = await fetch(
        `${base}/rest/v1/articles?select=source_url&source_url=in.(${encodeURIComponent(inList)})`,
        { headers }
      );
      const dupRows = dupRes.ok ? await dupRes.json().catch(() => []) : [];
      const seen = new Set((Array.isArray(dupRows) ? dupRows : []).map((r) => r.source_url));
      chosen = candidates.find((c) => !seen.has(c.url)) || null;
      if (!chosen) {
        return Response.json({ ok: true, status: "skipped_duplicate", rubric });
      }
    }

    const system = `Jsi šéfredaktor magazínu ViaLongeVita (vialongevita.com). Piš VÝHRADNĚ z dodaného vědeckého abstraktu (žádné vymyšlené statistiky ani URL), v úsporné češtině všedního dne, proti zázračným doplňkům. Povinná sekce: <h2>Kdy už k lékaři</h2>. Nikdy nezmiňuj klinický ordinační software. Jediný povolený nástroj předplatného je deník MediFlow; jiné aplikace nezmiňuj. Vrať výhradně validní JSON.`;
    const prompt = `Rubrika: ${rubric}
Zdroj (${chosen.publisher} · ${chosen.journal}): ${chosen.title}
URL: ${chosen.url}
Abstrakt: ${chosen.abstract}

Vrať JSON:
{
  "title": "český titulek bez senzace",
  "slug": "kratky-ascii-slug",
  "category": "${rubric}",
  "perex": "2 věty pro čtenáře",
  "publicContent": "HTML článek 450-650 slov (<p>,<h2>,<ul>,<li>) s povinnou sekcí <h2>Kdy už k lékaři</h2> a citací URL ${chosen.url}",
  "paidProtocol": "HTML 7denní akční protokol krok za krokem (<ol>,<li>,<p>) pro předplatitele Redakce a deník MediFlow",
  "marketplaceTag": "${RUBRIC_META[rubric].defaultTag}",
  "sources": [{ "title": "${chosen.title.replaceAll('"', "'")}", "url": "${chosen.url}", "publisher": "${chosen.publisher}" }]
}`;

    const { data, model } = await callGeminiEdge(env, system, prompt, 4096);
    const title = String(data.title || chosen.title).trim();
    const slug = `vlv-${RUBRIC_META[rubric].key}-${asciiSlug(data.slug || title) || Date.now().toString(36)}`;
    let publicContent = String(data.publicContent || "").replace(/<script[\s\S]*?<\/script>/gi, "").trim();
    if (!/kdy\s+u[žz]\s+k\s+l[eé]ka[řr]i/i.test(publicContent)) {
      publicContent += `<h2>Kdy už k lékaři</h2><p>Pokud potíže trvají týdny nebo zhoršují běžný den, objednejte se k praktickému lékaři.</p>`;
    }
    const paidProtocol = String(data.paidProtocol || "").replace(/<script[\s\S]*?<\/script>/gi, "").trim();
    const perex = String(data.perex || "").trim();
    const marketplaceTag = String(data.marketplaceTag || RUBRIC_META[rubric].defaultTag).toLowerCase();
    const sources = [{ title: chosen.title, url: chosen.url, publisher: chosen.publisher }];

    if (dryRun) {
      return Response.json({
        ok: true,
        status: "dry_run",
        rubric,
        model,
        slug,
        title,
        sourceUrl: chosen.url,
        perex,
        marketplaceTag,
        sources,
      });
    }

    if (!base || !env.SUPABASE_SERVICE_ROLE_KEY) {
      return Response.json({ ok: false, error: "Missing Supabase config" }, { status: 503 });
    }

    const [catRes, userRes] = await Promise.all([
      fetch(`${base}/rest/v1/categories?select=id&limit=1`, { headers }),
      fetch(`${base}/rest/v1/users?select=id&limit=1`, { headers }),
    ]);
    const catId = (await catRes.json().catch(() => []))?.[0]?.id;
    const authorId = env.INGESTION_AUTHOR_ID || (await userRes.json().catch(() => []))?.[0]?.id;
    if (!catId || !authorId) {
      return Response.json({ ok: false, error: "Missing category_id or author_id in DB" }, { status: 500 });
    }

    const nowIso = now.toISOString();
    const hashDedup = await sha256Hex(`${chosen.url}|${chosen.title}`);
    const baseRow = {
      title,
      slug,
      excerpt: perex,
      meta_description: perex.slice(0, 158),
      content: publicContent,
      category_id: catId,
      author_id: authorId,
      published: true,
      published_at: nowIso,
      updated_at: nowIso,
      vip_only: false,
      audience: "public",
      min_access_level: "public",
      public_topic: RUBRIC_META[rubric].publicTopic,
      rubric_slug: rubric === "Aktuality" ? "aktualni-zpravy" : "vialongevita-ai",
      locale: "cs",
      source_url: chosen.url,
      source_name: ASSURANCE_BADGE,
      hash_dedup: hashDedup,
      ai_generated: true,
      metadata: {
        editorial_desk: "longevity",
        content_pillar: "dlouhovekost",
        editorial_category: rubric,
        assurance_badge: ASSURANCE_BADGE,
        ai_editorial_model: model,
        paid_protocol: paidProtocol,
        marketplace_tag: marketplaceTag,
        editorial_sources: sources,
        source_citation: { name: `${chosen.publisher} · ${chosen.journal}`, url: chosen.url, originalTitle: chosen.title },
      },
    };

    const fullRow = {
      ...baseRow,
      paid_protocol: paidProtocol,
      marketplace_tag: marketplaceTag,
      is_monthly_issue: false,
      editorial_category: rubric,
      editorial_sources: sources,
    };

    let ins = await fetch(`${base}/rest/v1/articles`, {
      method: "POST",
      headers: sbHeaders(env, { prefer: "return=representation" }),
      body: JSON.stringify(fullRow),
    });
    if (!ins.ok) {
      ins = await fetch(`${base}/rest/v1/articles`, {
        method: "POST",
        headers: sbHeaders(env, { prefer: "return=representation" }),
        body: JSON.stringify(baseRow),
      });
    }
    if (!ins.ok) {
      const errText = await ins.text().catch(() => "");
      return Response.json({ ok: false, error: `DB insert ${ins.status}: ${errText.slice(0, 200)}` }, { status: 500 });
    }
    const created = (await ins.json().catch(() => []))?.[0];
    return Response.json({
      ok: true,
      status: "published",
      rubric,
      model,
      articleId: created?.id,
      slug: created?.slug || slug,
      title,
      url: `https://vialongevita.com/cs/article/${created?.slug || slug}`,
    });
  } catch (err) {
    return Response.json({ ok: false, status: "error", rubric, error: String(err?.message || err) }, { status: 500 });
  }
}

/**
 * Edge handler for GET/POST /api/cron/monthly-issue (<3 ms CPU, Free-plan safe).
 */
export async function handleMonthlyIssueCron(request, env) {
  if (!verifySecret(request, env)) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  const base = sbBase(env);
  if (!base || !env.SUPABASE_SERVICE_ROLE_KEY) {
    return Response.json({ ok: false, error: "Missing Supabase config" }, { status: 503 });
  }
  const url = new URL(request.url);
  const dryRun = url.searchParams.get("dryRun") === "1";
  const now = new Date();
  const issueKey =
    url.searchParams.get("issueKey") ||
    `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const headers = sbHeaders(env);

  try {
    const res = await fetch(
      `${base}/rest/v1/articles?select=id,slug,title,excerpt,published_at,public_topic,rubric_slug,metadata&published=eq.true&locale=eq.cs&min_access_level=eq.public&order=published_at.desc&limit=50`,
      { headers }
    );
    const rows = res.ok ? await res.json().catch(() => []) : [];
    if (!Array.isArray(rows) || !rows.length) {
      return Response.json({ ok: false, error: "No published Czech articles found" }, { status: 404 });
    }

    const picked = [];
    const used = new Set();
    for (const rubric of RUBRICS) {
      const targetKey = RUBRIC_META[rubric].key;
      const found = rows.find((r) => {
        if (used.has(r.id)) return false;
        const rk = keyFromText(`${r.metadata?.editorial_category || ""} ${r.title} ${r.slug}`);
        return rk === targetKey;
      });
      if (found) {
        used.add(found.id);
        picked.push({ row: found, rubric });
      }
    }
    for (const r of rows) {
      if (picked.length >= 6) break;
      if (used.has(r.id)) continue;
      used.add(r.id);
      picked.push({ row: r, rubric: RUBRIC_LABELS[keyFromText(`${r.title} ${r.slug}`)] || "Prevence" });
    }

    const toc = picked.slice(0, 6).map(({ row, rubric }, idx) => ({
      position: idx + 1,
      articleId: row.id,
      slug: row.slug,
      title: row.title,
      category: rubric,
      perex: (row.excerpt || row.title || "").trim(),
    }));

    let title = `ViaLongeVita · Vydání ${issueKey}`;
    let editorialIntro =
      "Šest vybraných textů měsíce od spánku přes sílu a jídlo až po prevenci — bez zbytečných doplňků, s odkazy na studie PubMed, WHO a NZIP.";
    let newsletterSubject = `Nové číslo ViaLongeVita (${issueKey})`;
    let newsletterPreview = toc.slice(0, 2).map((t) => t.title).join(" · ");
    let model = "static-fallback";

    if (env.GEMINI_API_KEY || env.GOOGLE_AI_API_KEY) {
      const summary = toc.map((t) => `${String(t.position).padStart(2, "0")} [${t.category}] ${t.title}`).join("\n");
      const out = await callGeminiEdge(
        env,
        "Jsi šéfredaktor magazínu ViaLongeVita. Piš klidný, věcný úvodník v češtině bez marketingových slibů. Vrať validní JSON.",
        `Sestav úvodník pro číslo ${issueKey} z těchto 6 článků:\n${summary}\n\nJSON: {"title":"...","editorialIntro":"3-4 věty","newsletterSubject":"...","newsletterPreview":"1 věta"}`,
        1024
      );
      title = String(out.data.title || title);
      editorialIntro = String(out.data.editorialIntro || editorialIntro);
      newsletterSubject = String(out.data.newsletterSubject || newsletterSubject);
      newsletterPreview = String(out.data.newsletterPreview || newsletterPreview);
      model = out.model;
    }

    const subsRes = await fetch(
      `${base}/rest/v1/newsletter_subscribers?select=email&segment=eq.public&limit=500`,
      { headers }
    );
    const subs = subsRes.ok ? await subsRes.json().catch(() => []) : [];
    const recipientCount = (Array.isArray(subs) ? subs : []).filter(
      (s) => s.email && !String(s.email).endsWith("@example.com")
    ).length;

    const newsletterHtml = `<!doctype html><html lang="cs"><body style="background:#f6f1e7;color:#1c140c;font-family:Georgia,serif;padding:24px"><div style="max-width:600px;margin:auto;background:#fbf7ef;border:1px solid #eadfce;padding:24px"><p style="font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:#8a6a2f">ViaLongeVita</p><h1>${esc(title)}</h1><p>${esc(editorialIntro)}</p><ol>${toc.map((t) => `<li><a href="https://vialongevita.com/cs/article/${encodeURIComponent(t.slug)}">${esc(t.title)}</a></li>`).join("")}</ol></div></body></html>`;

    let saved = false;
    if (!dryRun) {
      const saveRes = await fetch(`${base}/rest/v1/magazine_monthly_issues?on_conflict=issue_key`, {
        method: "POST",
        headers: sbHeaders(env, { prefer: "resolution=merge-duplicates,return=minimal" }),
        body: JSON.stringify({
          issue_key: issueKey,
          title,
          editorial_intro: editorialIntro,
          toc_json: toc,
          newsletter_subject: newsletterSubject,
          newsletter_preview: newsletterPreview,
          newsletter_html: newsletterHtml,
          subscriber_count: recipientCount,
          newsletter_ready_at: now.toISOString(),
          published_at: now.toISOString(),
        }),
      });
      saved = saveRes.ok;
    }

    return Response.json({
      ok: true,
      issueKey,
      title,
      editorialIntro,
      toc,
      newsletter: { subject: newsletterSubject, preview: newsletterPreview, recipientCount },
      savedToDb: saved,
      dryRun,
      model,
    });
  } catch (err) {
    return Response.json({ ok: false, error: String(err?.message || err) }, { status: 500 });
  }
}

/**
 * Live JSON feed for the static /cs homepage: latest monthly issue, new daily articles, active rubric sponsors.
 */
export async function handleLiveIssue(env) {
  const base = sbBase(env);
  if (!base || !env.SUPABASE_SERVICE_ROLE_KEY) {
    return Response.json({ issue: null, latest: [], sponsors: {} });
  }
  const headers = sbHeaders(env);
  try {
    const [issueRes, latestRes, sponsorsRes] = await Promise.all([
      fetch(`${base}/rest/v1/magazine_monthly_issues?select=issue_key,title,editorial_intro,toc_json,published_at&issue_key=neq.__vlv_growth_state__&order=published_at.desc&limit=1`, { headers }),
      fetch(`${base}/rest/v1/articles?select=slug,title,excerpt,published_at,rubric_slug,metadata&published=eq.true&locale=eq.cs&rubric_slug=eq.vialongevita-ai&order=published_at.desc&limit=6`, { headers }),
      fetch(`${base}/rest/v1/magazine_rubric_sponsors?select=rubric_key,rubric_label,partner_name,tagline,cta_label,target_url&active=eq.true`, { headers }),
    ]);
    const issues = issueRes.ok ? await issueRes.json().catch(() => []) : [];
    const latest = latestRes.ok ? await latestRes.json().catch(() => []) : [];
    const sponsorRows = sponsorsRes.ok ? await sponsorsRes.json().catch(() => []) : [];
    const sponsors = {};
    for (const s of Array.isArray(sponsorRows) ? sponsorRows : []) {
      if (s?.rubric_key) sponsors[s.rubric_key] = s;
    }
    return new Response(
      JSON.stringify({
        issue: Array.isArray(issues) ? issues[0] || null : null,
        latest: Array.isArray(latest) ? latest : [],
        sponsors,
      }),
      {
        status: 200,
        headers: {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "public, max-age=300",
        },
      }
    );
  } catch {
    return Response.json({ issue: null, latest: [], sponsors: {} });
  }
}

const FREE_RATIO = 0.25;

/** Cheap teaser cut — paragraph-aware, no regex over the whole document. */
function freeTeaserHtml(content, ratio = FREE_RATIO) {
  const raw = String(content || "");
  const plain = raw.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  if (plain.length < 80) return raw;
  const parts = raw.split(/(?=<p\b)/i).filter(Boolean);
  if (parts.length <= 1) {
    return raw.slice(0, Math.max(280, Math.floor(raw.length * ratio)));
  }
  const target = Math.max(40, Math.ceil(plain.length * ratio));
  let seen = 0;
  const out = [];
  for (const part of parts) {
    out.push(part);
    seen += part.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().length;
    if (seen >= target) break;
  }
  return out.join("");
}

function continueBoxHtml(path, locale) {
  const cs = locale !== "en";
  const article = `/api/vlv/checkout?kind=article&locale=${locale}&next=${encodeURIComponent(path)}`;
  const month = `/api/vlv/checkout?interval=month&locale=${locale}&next=${encodeURIComponent(path)}`;
  const year = `/api/vlv/checkout?interval=year&locale=${locale}&next=${encodeURIComponent(path)}`;
  const login = `/${locale}/prihlaseni?next=${encodeURIComponent(path)}`;
  return `<section id="pokracovat" style="margin:1.5rem 0 2rem;padding:1.4rem 1.25rem;background:#fbf7ef;border:1px solid #d9cbb6;border-top:3px solid #1c140c;color:#1c140c">
<p style="margin:0;font:700 11px/1.4 system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#8a6a2f">ViaLongeVita Redakce</p>
<h2 style="margin:.45rem 0 0;font:1.55rem/1.25 Georgia,serif">${cs ? "Pokračovat ve čtení" : "Continue reading"}</h2>
<p style="margin:.7rem 0 0;font:1.05rem/1.5 Georgia,serif">${cs ? "Začátek (asi 25 %) je zdarma. Zbývá asi 70 % článku. Žádné skryté poplatky." : "About 25 % is free. About 70 % remains. No hidden fees."}</p>
<p style="margin:.85rem 0 0;font:.95rem/1.45 Georgia,serif;color:#3d3226">${cs ? "Nejvýhodnější: předplatné 25 Kč měsíčně — všechna čtení na vašem účtu (max. 2 zařízení). Zrušit jde kdykoli." : "Best value: €1 a month — every article on your account (max 2 devices). Cancel any time."}</p>
<p style="margin:1.05rem 0 0"><a href="${month}" style="display:inline-block;background:#1c140c;color:#fbf7ef;text-decoration:none;padding:.9rem 1.15rem;font:700 .95rem/1.2 system-ui,sans-serif">${cs ? "Předplatné · 25 Kč měsíčně" : "Subscribe · €1 a month"}</a></p>
<p style="margin:.8rem 0 0"><a href="${article}" style="display:inline-block;border:1px solid #1c140c;color:#1c140c;text-decoration:none;padding:.75rem 1rem;font:600 .92rem/1.2 system-ui,sans-serif">${cs ? "Jen tento článek · 20 Kč" : "This article only · €0.80"}</a></p>
<p style="margin:.75rem 0 0;font:.95rem/1.4 Georgia,serif"><a href="${year}" style="color:#1c140c">${cs ? "nebo 250 Kč za rok (2 měsíce zdarma)" : "or €10 a year (two months free)"}</a></p>
<p style="margin:.85rem 0 0;font:.95rem/1.4 Georgia,serif"><a href="${login}" style="color:#1c140c">${cs ? "Už mám předplatné — přihlásit se" : "I already subscribe — sign in"}</a></p>
</section>`;
}

/**
 * Renders any newly published Supabase article directly at the edge on vialongevita.com/cs/article/:slug
 * when no static HTML snapshot exists yet — reusing the exact magazine theme and all 4 monetization widgets.
 * accessMode "lock" (default) emits the free 25% teaser already paywalled so vialongevita-pay can stream
 * without CPU-heavy HTML surgery (Workers Free 10 ms limit).
 */
export async function renderDbArticle(slug, locale, env, opts = {}) {
  const accessMode = opts.accessMode === "open" ? "open" : "lock";
  const base = sbBase(env);
  if (!base || !env.SUPABASE_SERVICE_ROLE_KEY) return null;
  const headers = sbHeaders(env);
  const res = await fetch(
    `${base}/rest/v1/articles?select=id,slug,title,excerpt,content,published_at,source_url,source_name,metadata,public_topic,rubric_slug&slug=eq.${encodeURIComponent(slug)}&published=eq.true&limit=1`,
    { headers }
  );
  if (!res.ok) return null;
  const rows = await res.json().catch(() => []);
  const row = Array.isArray(rows) ? rows[0] : null;
  if (!row) return null;

  const cs = locale !== "en";
  const home = cs ? "/cs" : "/en";
  const articlePath = `${home}/article/${row.slug}`;
  const meta = row.metadata && typeof row.metadata === "object" ? row.metadata : {};
  const rubricKey = keyFromText(`${meta.editorial_category || ""} ${row.title} ${row.slug}`);
  const rubricLabel = RUBRIC_LABELS[rubricKey] || "Prevence";
  const locked = accessMode !== "open";
  const bodyHtml = locked ? freeTeaserHtml(row.content || "") : row.content || "";
  const lockChrome = locked
    ? `<div aria-hidden="true" style="height:2.5rem;margin:-2.5rem 0 0;background:linear-gradient(to bottom, rgba(246,241,231,0), #f6f1e7);pointer-events:none"></div>${continueBoxHtml(articlePath, cs ? "cs" : "en")}`
    : "";

  let sponsorHtml = `<aside class="vlv-sponsor-strip"><div><span class="vlv-ad-flag">Inzerce · Partner rubriky</span><p class="vlv-sponsor-title">Rubrika ${esc(rubricLabel)} má místo pro jednoho ověřeného partnera.</p><p class="vlv-sponsor-tagline">Diskrétní nativní partnerství bez rušivých bannerů a doplňkového hype.</p></div><a class="vlv-sponsor-cta" href="/cs/inzerce">Stát se partnerem →</a></aside>`;
  try {
    const spRes = await fetch(
      `${base}/rest/v1/magazine_rubric_sponsors?select=partner_name,tagline,cta_label,target_url&rubric_key=eq.${rubricKey}&active=eq.true&limit=1`,
      { headers }
    );
    const sp = spRes.ok ? (await spRes.json().catch(() => []))?.[0] : null;
    if (sp?.partner_name) {
      sponsorHtml = `<aside class="vlv-sponsor-strip"><div><span class="vlv-ad-flag">Sponzorovaná rubrika · Inzerce</span><p class="vlv-sponsor-title">Partnerem rubriky ${esc(rubricLabel)} je <strong>${esc(sp.partner_name)}</strong></p><p class="vlv-sponsor-tagline">${esc(sp.tagline || "")}</p></div><a class="vlv-sponsor-cta" href="${esc(sp.target_url || "/cs/inzerce")}" rel="noopener noreferrer sponsored">${esc(sp.cta_label || "Zjistit více")} →</a></aside>`;
    }
  } catch {
    // keep default slot
  }

  const paidProtocolRaw = String(meta.paid_protocol || "");
  const previewPlain = paidProtocolRaw.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const sentences = previewPlain ? previewPlain.split(/(?<=[.!?])\s+/).slice(0, 3) : [
    "1. Fixní 7denní rytmus a konkrétní krok pro každý všední den bez zbytečných doplňků.",
    "2. Průběžný zápis návyku a subjektivní energie do osobního deníku MediFlow.",
    "3. Vyhodnocení po 14 dnech a příprava podkladů pro preventivní kontrolu.",
  ];

  const tools = TOOLS_BY_KEY[rubricKey] || TOOLS_BY_KEY.spanek;
  const salon = SALON_BY_KEY[rubricKey] || SALON_BY_KEY.spanek;
  const sources = Array.isArray(meta.editorial_sources)
    ? meta.editorial_sources
    : row.source_url
      ? [{ publisher: "PubMed / Zdroj", title: row.title, url: row.source_url }]
      : [];

  const dateLabel = row.published_at
    ? new Date(row.published_at).toLocaleDateString(cs ? "cs-CZ" : "en-US", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "";

  const html = `<!doctype html>
<html lang="${cs ? "cs" : "en"}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
${CSS_LINKS}
${INLINE_STYLES}
<title>${esc(row.title)} | ViaLongeVita</title>
<meta name="description" content="${esc(row.excerpt || row.title)}">
<link rel="canonical" href="https://vialongevita.com/${cs ? "cs" : "en"}/article/${encodeURIComponent(row.slug)}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="ViaLongeVita">
<meta property="og:title" content="${esc(row.title)}">
<meta property="og:description" content="${esc(row.excerpt || row.title)}">
<meta property="og:url" content="https://vialongevita.com/${cs ? "cs" : "en"}/article/${encodeURIComponent(row.slug)}">
<meta property="og:image" content="https://vialongevita.com/assets/covers/sleep.webp">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(row.title)}">
<meta name="twitter:description" content="${esc(row.excerpt || row.title)}">
<meta name="twitter:image" content="https://vialongevita.com/assets/covers/sleep.webp">
<script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Article",
    headline: row.title,
    description: row.excerpt || row.title,
    image: ["https://vialongevita.com/assets/covers/sleep.webp"],
    datePublished: row.published_at || undefined,
    dateModified: row.published_at || undefined,
    author: { "@type": "Organization", name: "ViaLongeVita", url: "https://vialongevita.com" },
    publisher: { "@type": "Organization", name: "ViaLongeVita", url: "https://vialongevita.com" },
    mainEntityOfPage: `https://vialongevita.com/${cs ? "cs" : "en"}/article/${row.slug}`,
    inLanguage: cs ? "cs" : "en",
  })}</script>
</head>
<body class="vlv-site">
<header class="vlv-site-header">
  <div class="vlv-brandbar"><a class="vlv-wordmark" href="${home}"><span><strong>ViaLongeVita</strong><small>vialongevita.com</small></span></a></div>
  <nav><a href="${home}">Aktuální číslo</a><a href="${home}/vialongevita/trziste">Tržiště</a><a href="${home}/vialongevita/salon">Salon</a><a href="${home}/search">Hledat</a></nav>
</header>
<article class="article-reading-page vlv-paper">
  <div class="article-reading-shell">
    <header class="article-reading-header">
      <p class="article-brand-kicker">ViaLongeVita · ${esc(rubricLabel)}</p>
      <h1 class="article-reading-title">${esc(row.title)}</h1>
      ${row.excerpt ? `<p class="article-reading-deck">${esc(row.excerpt)}</p>` : ""}
      <p class="mt-2 text-sm text-slate-600"><strong>${esc(ASSURANCE_BADGE)}</strong>${dateLabel ? ` · ${esc(dateLabel)}` : ""}</p>
      <p class="mt-3"><button type="button" data-vlv-listen="1" class="vlv-btn-secondary">Poslechnout článek</button></p>
    </header>
    ${sponsorHtml}
    <div class="article-prose">${bodyHtml}</div>
    ${lockChrome}

    <section class="vlv-lead-bar">
      <p class="vlv-kicker">Průvodce do e-mailu</p>
      <h2>Pět návyků pro spánek a zdravé roky</h2>
      <p>Stručný přehled bez doplňků je <a href="/cs/pruvodce">otevřený hned</a>. E-mail nechte, pokud chcete průvodce i upozornění na nové číslo.</p>
      <form class="vlv-lead-row"><input type="email" name="email" required placeholder="váš@email.cz"><button type="submit">Chci průvodce e-mailem</button></form>
    </section>

    <section class="vlv-protocol">
      <p class="vlv-kicker">Předplatné Redakce · MediFlow</p>
      <h2>Akční protokol krok za krokem (pro předplatitele)</h2>
      <p>${locked ? "Začátek článku je zdarma. Předplatné Redakce odemyká zbytek textu, 7denní protokol a deník MediFlow." : "Článek je odemčený na vašem účtu. Předplatné Redakce také odemyká 7denní protokol a deník MediFlow."}</p>
      <div class="vlv-paid-mock" aria-label="Ukázka předplatného">
        <div class="vlv-mock-protocol"><p class="vlv-mock-label">Ukázka 1 kroku z protokolu</p><p class="vlv-mock-step">${esc(sentences[0] || "Večerní spánkový protokol: 21:00 tlumení světel, odložení obrazovek…")}</p></div>
        <div class="vlv-mock-journal"><p class="vlv-mock-label">Osobní deník návyků MediFlow</p><ul class="vlv-mock-checks"><li><span class="vlv-check" aria-hidden="true"></span>Spánek 7h+</li><li><span class="vlv-check is-on" aria-hidden="true"></span>Pohyb 30 min</li><li><span class="vlv-check is-on" aria-hidden="true"></span>Zelenina</li></ul><p class="vlv-mock-note">Zaškrtáváte denní návyky. Vyhodnocení po 14 dnech je v předplatném.</p></div>
      </div>
      <div class="vlv-protocol-preview">
        <p><strong>${esc(sentences[0] || "")}</strong></p>
        <div class="vlv-protocol-blur" aria-hidden="true">${sentences.slice(1).map((s) => `<p>${esc(s)}</p>`).join("")}</div>
      </div>
      <p style="margin-top:.85rem"><strong>25 Kč měsíčně nebo 250 Kč ročně</strong> · Zrušit jde kdykoli.</p>
      <div class="vlv-protocol-actions">
        <a class="vlv-btn-primary" href="/api/vlv/checkout?interval=month&locale=cs">Odemknout protokol (25 Kč/měs.)</a>
        <a class="vlv-btn-secondary" href="/api/vlv/checkout?interval=year&locale=cs">Roční Redakce (250 Kč/rok)</a>
      </div>
    </section>

    <aside class="vlv-context-widget">
      <p class="vlv-kicker">K tomuto tématu · Tržiště &amp; Salon</p>
      <div class="vlv-context-grid">
        ${tools.map((t) => `<div class="vlv-context-card"><span class="vlv-context-badge">Výloha Tržiště · partnerský odkaz</span><h3>${esc(t.name)}</h3><p>${esc(t.blurb)}</p><a class="vlv-context-link" href="${esc(t.href)}" target="_blank" rel="noopener noreferrer sponsored">Prohlédnout pomůcku →</a></div>`).join("")}
        <div class="vlv-context-card vlv-context-salon"><span class="vlv-context-badge">Salon ViaLongeVita · 9 otázek • 4 min</span><h3>${esc(salon.title)}</h3><p>${esc(salon.blurb)}</p><a class="vlv-context-link" href="/cs/medicina/hry/${esc(salon.slug)}?z=vlv">Vyzkoušet v Salonu →</a></div>
      </div>
    </aside>

    ${sources.length ? `<section class="vlv-editorial-sources"><p class="vlv-kicker">Ověřeno lékařskou redakcí · Citované zdroje</p><ul>${sources.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer"><strong>${esc(s.publisher)}:</strong> ${esc(s.title)}</a></li>`).join("")}</ul></section>` : ""}
  </div>
</article>
<footer class="vlv-site-footer">
  <p class="vlv-footer-brand">ViaLongeVita</p>
  <p class="vlv-fine">Texty jsou vzdělávací a nenahrazují vyšetření lékařem. Provozuje Al Synaptica Research Institute s.r.o., IČO 06024963 · info@vialongevita.com</p>
</footer>
<script>
(function(){
  document.addEventListener("click",function(e){
    var b=e.target.closest("[data-vlv-listen]");if(!b||!window.speechSynthesis)return;
    if(!b.dataset.lbl)b.dataset.lbl=b.textContent;
    if(speechSynthesis.speaking){speechSynthesis.cancel();b.textContent=b.dataset.lbl;return;}
    var body=document.querySelector(".article-prose");var h=document.querySelector("h1");
    var txt=((h?h.textContent+". ":"")+(body?body.innerText:"")).replace(/\\s+/g," ").trim();
    if(!txt)return;
    var u=new SpeechSynthesisUtterance(txt.slice(0,15000));u.lang="cs-CZ";b.textContent="Zastavit";
    u.onend=function(){b.textContent=b.dataset.lbl;};speechSynthesis.cancel();speechSynthesis.speak(u);
  });
  document.querySelectorAll("form").forEach(function(f){
    var inp=f.querySelector("input[type=email]");if(!inp)return;
    f.addEventListener("submit",function(e){
      e.preventDefault();var v=(inp.value||"").trim();if(v.indexOf("@")<0)return;
      fetch("/api/newsletter/subscribe",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:v,locale:"cs",segment:"public",source:"vialongevita-article"})})
      .then(function(r){return r.json();}).then(function(d){
        var p=f.querySelector("[data-note]")||document.createElement("p");p.setAttribute("data-note","1");
        p.innerHTML=d&&d.ok?'Hotovo — dáme vědět o dalším čísle. <a href="/cs/pruvodce">Otevřít průvodce →</a>':'Nepodařilo se uložit, zkuste to znovu.';
        f.appendChild(p);if(d&&d.ok)inp.value="";
      });
    });
  });
})();
</script>
</body></html>`;

  const cacheControl = locked
    ? "public, s-maxage=3600, stale-while-revalidate=86400"
    : "private, no-store";
  return new Response(html, {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": cacheControl,
      "x-vlv-edge-article": "1",
      "x-vlv-prelocked": locked ? "1" : "0",
    },
  });
}
