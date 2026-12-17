/**
 * ViaLongeVita editorial cron — PubMed + Gemini on vialongevita-pay (Workers Free).
 * Stores HTML in KV: article:<slug> + index articles:list.
 * Never logs or embeds API_ACCESS_TOKEN.
 */

import {
  BRAND,
  EDITORIAL_SIGNATURE,
  pickTopic,
  findTopicById,
  stripCliches,
  containsForbidden,
} from "./vlv-editorial-topics.js";

const ZWSP = "\u200b";
// Google returns 404 for gemini-2.5-flash on new API keys ("no longer available to new users").
// Use their recommended successor; report notes the swap.
const GEMINI_MODEL = "gemini-3.5-flash-lite";
const LIST_KEY = "articles:list";

function slugify(title) {
  const map = {
    á: "a",
    č: "c",
    ď: "d",
    é: "e",
    ě: "e",
    í: "i",
    ň: "n",
    ó: "o",
    ř: "r",
    š: "s",
    ť: "t",
    ú: "u",
    ů: "u",
    ý: "y",
    ž: "z",
  };
  let s = String(title || "")
    .toLowerCase()
    .split("")
    .map((ch) => map[ch] || ch)
    .join("");
  s = s.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return (s || "clanek").slice(0, 72);
}

function articleSlugForTopic(topic) {
  return `vlv-${topic.id}-${slugify(topic.title)}`;
}

function injectInvisibleWatermark(html, domain = "vialongevita.com") {
  const mark = [...domain].join(ZWSP);
  const comment = `<!-- vlv-wm:${mark} -->`;
  if (/<\/body>/i.test(html)) return html.replace(/<\/body>/i, `${comment}</body>`);
  return html + comment;
}

function endBoxes() {
  return `<aside class="vlv-art-cta" data-vlv-art-cta="1">
<p><strong>Bezplatný výpočet Štíhlého talíře</strong> nebo domácí pohybové protokoly.</p>
<p><a href="/cs/predplatne#talir-demo">Spočítat můj talíř →</a>
· <a href="/cs/vialongevita/protokoly">Domácí protokoly →</a>
· <a href="/cs/predplatne">14 dní PRO za 49 Kč →</a></p>
</aside>
<aside class="vlv-art-method" data-vlv-art-method="1">
<h2>Metodika a ověřené zdroje</h2>
<p>Opíráme se o PubMed, WHO a NZIP.</p>
<p class="vlv-art-sign" data-vlv-sign="1"><em>${EDITORIAL_SIGNATURE}</em></p>
</aside>`;
}

function studyListHtml(studies) {
  const studyLinks = (studies || [])
    .map((s) => {
      const pmid = String(s.pmid || "").replace(/\D/g, "");
      const title = String(s.title || "Studie").replace(/</g, "&lt;");
      const href = s.href || (pmid ? `https://pubmed.ncbi.nlm.nih.gov/${pmid}/` : "");
      if (!href) return "";
      const pmidLink = pmid
        ? ` — <a href="${href}" rel="noopener noreferrer">PMID ${pmid}</a>`
        : "";
      return `<li><a href="${href}" rel="noopener noreferrer">${title}</a>${pmidLink}</li>`;
    })
    .filter(Boolean)
    .join("");
  return (
    studyLinks ||
    `<li><a href="https://www.who.int/news-room/fact-sheets/detail/physical-activity" rel="noopener noreferrer">WHO physical activity</a></li>
<li><a href="https://www.nzip.cz/" rel="noopener noreferrer">NZIP</a></li>`
  );
}

async function httpOk(url) {
  try {
    const r = await fetch(url, {
      method: "GET",
      headers: { "user-agent": "ViaLongeVitaEditorial/1.0 (+https://vialongevita.com)" },
      redirect: "follow",
    });
    return r.status >= 200 && r.status < 300;
  } catch {
    return false;
  }
}

async function pubmedStudies(query, limit = 4) {
  const term = encodeURIComponent(query || "longevity protein adults");
  const searchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&retmode=json&retmax=${limit}&term=${term}`;
  const search = await fetch(searchUrl, {
    headers: { "user-agent": "ViaLongeVitaEditorial/1.0" },
  }).then((r) => r.json());
  const ids = search?.esearchresult?.idlist || [];
  if (!ids.length) return [];
  const fetchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&retmode=xml&id=${ids.join(",")}`;
  const xml = await fetch(fetchUrl, {
    headers: { "user-agent": "ViaLongeVitaEditorial/1.0" },
  }).then((r) => r.text());
  const studies = [];
  const blocks = String(xml).split(/<PubmedArticle>/i).slice(1);
  for (const block of blocks.slice(0, limit)) {
    const pmid = (block.match(/<PMID[^>]*>(\d+)<\/PMID>/i) || [])[1];
    const title = (block.match(/<ArticleTitle>([\s\S]*?)<\/ArticleTitle>/i) || [])[1]
      ?.replace(/<[^>]+>/g, "")
      .trim();
    if (!pmid || !title) continue;
    const href = `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`;
    studies.push({ pmid, title, href });
  }
  return studies;
}

async function callGemini(env, prompt, generationConfig = {}) {
  const token = String(env.API_ACCESS_TOKEN || env.GEMINI_API_KEY || "").trim();
  if (!token) {
    return {
      ok: false,
      error:
        "Chybí API_ACCESS_TOKEN. Workers & Pages → vialongevita-pay → Settings → Variables and Secrets → přidejte secret API_ACCESS_TOKEN. Cron článek neuloží.",
    };
  }
  // Token via header only — never in URL, logs, or commits.
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;
  let data;
  try {
    const resp = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": token },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.85,
          maxOutputTokens: 2048,
          ...generationConfig,
        },
      }),
    });
    if (!resp.ok) {
      let detail = "";
      try {
        const errJson = await resp.json();
        detail = String(errJson?.error?.message || errJson?.error?.status || "").slice(0, 180);
      } catch {
        detail = "";
      }
      return {
        ok: false,
        error: detail ? `Gemini HTTP ${resp.status}: ${detail}` : `Gemini HTTP ${resp.status}`,
      };
    }
    data = await resp.json();
  } catch {
    return { ok: false, error: "Gemini request failed" };
  }
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join("\n") || "";
  if (!text.trim()) return { ok: false, error: "Gemini empty response" };
  return { ok: true, text };
}

/**
 * Czech Proofreader Gate — second Gemini pass.
 * Fixes spelling/punctuation/AI Czech; REJECT means do not store the article.
 */
async function czechProofreaderGate(env, bodyHtml) {
  const prompt = `Jsi český korektor (Czech Proofreader Gate) pro magazín ${BRAND}.
Úkol: oprav pravopis, interpunkci, shodu a nepřirozené AI formulace.
Zachovej jen tagy <p> a <h2>. Žádné <html>, žádný markdown.
Nepiš Al Synaptica, IČO ani anglické klišé.
Když text nejde použít jako srozumitelná čeština, vrať přesně jedno slovo: REJECT
Jinak vrať jen opravené HTML.

HTML:
${bodyHtml}`;

  const res = await callGemini(env, prompt, { temperature: 0.2, maxOutputTokens: 2048 });
  if (!res.ok) return res;
  let out = String(res.text || "")
    .replace(/^```html?\s*/i, "")
    .replace(/```$/i, "")
    .trim();
  if (!out || /^REJECT\b/i.test(out)) {
    return { ok: false, error: "Czech Proofreader Gate: REJECT" };
  }
  if (!/<p[\s>]/i.test(out)) {
    return { ok: false, error: "Czech Proofreader Gate: chybí odstavce" };
  }
  out = stripCliches(out);
  out = stripCliches(out);
  const bad = containsForbidden(out);
  if (bad) return { ok: false, error: `Czech Proofreader Gate: zakázaný výraz ${bad}` };
  return { ok: true, text: out };
}

function wrapArticleHtml(topic, bodyHtml, studies) {
  const slug = articleSlugForTopic(topic);
  const sources = studyListHtml(studies);

  let html = `<!doctype html>
<html lang="cs" data-site="vialongevita" data-vlv-editorial="1">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${topic.title} | ${BRAND}</title>
<meta name="description" content="${topic.title}"/>
<link rel="canonical" href="https://vialongevita.com/cs/article/${slug}"/>
<meta name="publisher" content="${EDITORIAL_SIGNATURE}"/>
<script src="/assets/js/content-guard.js" defer></script>
<style>
body{margin:0;background:#f6f1e7;color:#1c140c;font:18px/1.55 Georgia,"Times New Roman",serif}
main{max-width:44rem;margin:auto;padding:2rem 1.25rem 3rem}
h1{font:600 clamp(1.7rem,4vw,2.2rem)/1.2 Georgia,serif;margin:0 0 1rem}
h2{font:600 1.2rem/1.3 Georgia,serif;margin:1.4rem 0 .55rem}
p{margin:0 0 1rem}
.vlv-kicker{font:.72rem/1.2 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#8a6a2f}
.vlv-art-cta,.vlv-art-method{margin:1.5rem 0;padding:1.05rem 1rem;border:1px solid #d9cbb6;background:#fffdf8}
.vlv-art-sign{margin:.85rem 0 0;color:#5a4a36;font-size:.95rem}
a{color:#8a6a2f}
</style>
</head>
<body class="article-reading-page">
<main class="vlv-article-main" data-vlv-article="1">
<p class="vlv-kicker">${BRAND}</p>
<h1>${topic.title}</h1>
<article>
${bodyHtml}
<p class="vlv-art-sign" data-vlv-sign="1"><em>${EDITORIAL_SIGNATURE}</em></p>
<h2>Odkazy na studie</h2>
<ul>${sources}</ul>
${endBoxes()}
</article>
</main>
</body>
</html>`;

  html = injectInvisibleWatermark(html);
  return { slug, html };
}

function diversifySentences(html) {
  // Light anti-AI: break long paragraphs into 3–4 line chunks where possible.
  return String(html || "").replace(/<p>([\s\S]*?)<\/p>/gi, (_, inner) => {
    const text = String(inner).replace(/\s+/g, " ").trim();
    if (text.length < 220) return `<p>${text}</p>`;
    const parts = text.split(/(?<=[.!?])\s+/);
    const chunks = [];
    let buf = [];
    for (const s of parts) {
      buf.push(s);
      if (buf.length >= 3) {
        chunks.push(`<p>${buf.join(" ")}</p>`);
        buf = [];
      }
    }
    if (buf.length) chunks.push(`<p>${buf.join(" ")}</p>`);
    return chunks.join("\n");
  });
}

async function validateStudyLinks(studies) {
  const ok = [];
  for (const s of studies || []) {
    if (await httpOk(s.href)) ok.push(s);
  }
  return ok;
}

/**
 * Core publish job — call from cron (after random offset) or manual admin trigger.
 * opts.topicId — force a topic (e.g. prot-talir-03 for KV rewrite).
 */
export async function runEditorialPublish(env, opts = {}) {
  if (!env?.ACCESS) {
    return { ok: false, error: "KV ACCESS binding chybí. Workers & Pages → vialongevita-pay → nastavte KV namespace." };
  }
  const token = String(env.API_ACCESS_TOKEN || env.GEMINI_API_KEY || "").trim();
  if (!token) {
    return {
      ok: false,
      error:
        "Chybí API_ACCESS_TOKEN. Workers & Pages → vialongevita-pay → Settings → Variables and Secrets → secret API_ACCESS_TOKEN. Cron článek neuloží.",
    };
  }

  const topic =
    (opts.topicId && findTopicById(String(opts.topicId))) ||
    (opts.slug &&
      findTopicById(
        String(opts.slug)
          .replace(/^vlv-/, "")
          .split("-")
          .slice(0, 3)
          .join("-")
      )) ||
    pickTopic(Date.now());

  // Prefer exact topic when rewriting the known restaurant-lunch slug.
  let resolved = topic;
  if (opts.slug === "vlv-prot-talir-03-obed-v-restauraci-a-hubnuti-jak-to-skloubit-bez-vazeni") {
    resolved = findTopicById("prot-talir-03") || topic;
  }
  if (opts.topicId === "prot-talir-03") {
    resolved = findTopicById("prot-talir-03") || topic;
  }

  const studiesRaw = await pubmedStudies(resolved.pubmed, 4);
  const studies = await validateStudyLinks(studiesRaw);
  if (studies.length < 1) {
    const whoOk = await httpOk("https://www.who.int/news-room/fact-sheets/detail/physical-activity");
    if (!whoOk) {
      return { ok: false, error: "Žádný ověřený zdroj (HTTP 200) — článek neuložen." };
    }
  }

  const studyBrief = (studies.length ? studies : studiesRaw)
    .slice(0, 5)
    .map((s, i) => `${i + 1}. ${s.title} (PMID ${s.pmid}: ${s.href})`)
    .join("\n");

  const prompt = `Napiš vzdělávací článek v prosté češtině pro magazín ${BRAND}.
Značka: ${BRAND}. Podpis: ${EDITORIAL_SIGNATURE}.
Zakázaná slova: MediFlow, ViaLongeVita Flow, PWA, Mifflin, deficit; žádné Al Synaptica, žádné IČO.
Téma: ${resolved.title}
Úhel: ${resolved.angle}
Studie (cituj přirozeně, bez žargonu; u odkazů stačí zmínit PubMed):
${studyBrief || "WHO physical activity + NZIP prevence"}
Požadavky:
- Střídej délku vět. Odstavce 3–4 věty.
- Žádná klišé typu „v dnešní uspěchané době“, „závěrem lze říci“, „je důležité si uvědomit“, „ponořme se“, „klíčový faktor“.
- Vrať jen HTML: <p>…</p> a případně <h2>…</h2>. Bez <html>.`;

  const gen = await callGemini(env, prompt);
  if (!gen.ok) return gen;

  let body = stripCliches(gen.text);
  body = stripCliches(body);
  body = diversifySentences(body);
  const bad = containsForbidden(body + resolved.title);
  if (bad) {
    return { ok: false, error: `Zakázaný výraz: ${bad}` };
  }

  const proof = await czechProofreaderGate(env, body);
  if (!proof.ok) return proof;
  body = diversifySentences(proof.text);

  const { slug, html } = wrapArticleHtml(resolved, body, studies.length ? studies : studiesRaw);
  const badHtml = containsForbidden(html);
  if (badHtml) {
    return { ok: false, error: `Zakázaný výraz v HTML: ${badHtml}` };
  }

  const hrefs = [...html.matchAll(/href="(https:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/\d+\/)"/g)].map((m) => m[1]);
  for (const href of hrefs) {
    if (!(await httpOk(href))) {
      return { ok: false, error: `Studie bez HTTP 200: ${href}` };
    }
  }
  if (!/PMID\s+\d+/i.test(html) && studies.length) {
    return { ok: false, error: "Chybí klikací PMID odkazy — článek neuložen." };
  }

  const record = {
    slug,
    title: resolved.title,
    locale: "cs",
    rubrika: resolved.rubrika,
    topicId: resolved.id,
    publishedAt: new Date().toISOString(),
    proofreader: "czech-proofreader-gate",
    signature: EDITORIAL_SIGNATURE,
    html,
  };
  await env.ACCESS.put(`article:${slug}`, JSON.stringify(record));
  let list = [];
  try {
    list = JSON.parse((await env.ACCESS.get(LIST_KEY)) || "[]");
    if (!Array.isArray(list)) list = [];
  } catch {
    list = [];
  }
  list = [{ slug, title: resolved.title, publishedAt: record.publishedAt, locale: "cs" }, ...list.filter((x) => x.slug !== slug)].slice(
    0,
    200
  );
  await env.ACCESS.put(LIST_KEY, JSON.stringify(list));
  return { ok: true, slug, title: resolved.title, proofreader: true };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Mon/Wed/Fri editorial with random offset via waitUntil (Workers Free: one daily cron). */
export function shouldRunEditorialToday(date = new Date()) {
  const d = date.getUTCDay(); // 0 Sun … 1 Mon … 3 Wed … 5 Fri
  return d === 1 || d === 3 || d === 5;
}

/**
 * Schedule editorial after a random delay (0–20 min) without blocking retention cron.
 * Cron fires daily 07:00 UTC (= 08:00 Europe/Prague in winter CET, 09:00 in summer CEST).
 */
export async function scheduleEditorialCron(event, env, ctx) {
  const now = new Date(event?.scheduledTime || Date.now());
  if (!shouldRunEditorialToday(now)) return { skipped: true, reason: "not_mwf" };
  const offsetMs = Math.floor(Math.random() * 20 * 60 * 1000); // 0–20 min
  const job = (async () => {
    await sleep(offsetMs);
    return runEditorialPublish(env);
  })();
  if (ctx && typeof ctx.waitUntil === "function") {
    ctx.waitUntil(job);
    return { scheduled: true, offsetMs };
  }
  return job;
}

/** Serve KV-backed editorial article HTML if present. */
export async function serveKvArticle(request, env, pathname) {
  const m = String(pathname || "").match(/^\/(cs|en)\/article\/([a-z0-9-]+)$/i);
  if (!m || !env?.ACCESS) return null;
  const slug = m[2];
  let raw = await env.ACCESS.get(`article:${slug}`);
  if (!raw) return null;
  let record;
  try {
    record = JSON.parse(raw);
  } catch {
    return null;
  }
  const html = record.html || raw;
  if (!html || html.length < 200) return null;
  const headers = {
    "content-type": "text/html; charset=utf-8",
    "cache-control": "public, max-age=3600, s-maxage=86400",
    "x-vlv-editorial-kv": "1",
    "x-frame-options": "DENY",
    "x-content-type-options": "nosniff",
    "referrer-policy": "strict-origin-when-cross-origin",
    "x-robots-tag": "noai, noimageai",
  };
  if (request.method === "HEAD") return new Response(null, { status: 200, headers });
  return new Response(html, { status: 200, headers });
}
