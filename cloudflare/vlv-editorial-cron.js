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
  coversForRubrika,
} from "./vlv-editorial-topics.js";
import { socialDraftsForArticle } from "../workers/growth-engine/src/policy.mjs";

const ZWSP = "\u200b";
// Google returns 404 for gemini-2.5-flash on new API keys; use recommended successor.
const GEMINI_MODEL = "gemini-3.5-flash-lite";
const LIST_KEY = "articles:list";
const SIGN = EDITORIAL_SIGNATURE;
const ORIGIN = "https://vialongevita.com";

/** Rubrika → default cover (first in pool). Prefer pickCoverForRubrika with KV history. */
export function coverForRubrika(rubrika) {
  const pool = coversForRubrika(rubrika);
  return pool[0] || "/assets/covers/food-2.webp";
}

/** Pick cover from rubrika pool that is not among the last 3 covers stored in articles:list. */
export async function pickCoverForRubrika(env, rubrika) {
  const pool = coversForRubrika(rubrika);
  let recent = [];
  try {
    const list = JSON.parse((await env?.ACCESS?.get(LIST_KEY)) || "[]");
    if (Array.isArray(list)) {
      recent = list
        .slice(0, 3)
        .map((row) => row && row.cover)
        .filter(Boolean);
    }
  } catch {
    recent = [];
  }
  const fresh = pool.filter((c) => !recent.includes(c));
  const pickFrom = fresh.length ? fresh : pool;
  return pickFrom[Math.floor(Math.random() * pickFrom.length)] || pool[0];
}

export function coverAltCs(title, rubrika) {
  const t = String(title || "").trim();
  const desk =
    {
      vyziva: "Výživa a Štíhlý talíř",
      jidlo: "Výživa a Štíhlý talíř",
      spanek: "Spánek",
      pohyb: "Pohyb",
      starnuti: "Zdravé stárnutí",
      prevence: "Prevence",
      aktuality: "Aktuality",
    }[String(rubrika || "").toLowerCase()] || "Magazín ViaLongeVita";
  return t ? `${t} — ${desk}` : `Ilustrace rubriky ${desk}`;
}

function escapeAttr(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;");
}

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

function plainText(html) {
  return String(html || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normHeading(s) {
  return plainText(s)
    .toLowerCase()
    .replace(/[–—,:;.!?…„""'\s]+/g, " ")
    .trim();
}

/** Remove first (and any) h2 whose text equals the article H1/title. */
function stripDuplicateTitleH2(bodyHtml, title) {
  const want = normHeading(title);
  if (!want) return String(bodyHtml || "");
  let removed = false;
  return String(bodyHtml || "").replace(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi, (full, inner) => {
    if (normHeading(inner) === want) {
      removed = true;
      return "";
    }
    // Also drop the first h2 if it equals title even after partial match
    if (!removed && normHeading(inner) === want) return "";
    return full;
  });
}

/** Strip all Redakce signatures from body; caller adds exactly one. */
function stripSignatures(html) {
  return String(html || "")
    .replace(new RegExp(`<p\\b[^>]*>\\s*(?:<em>)?\\s*${SIGN}\\s*(?:</em>)?\\s*</p>`, "gi"), "")
    .replace(new RegExp(SIGN, "gi"), "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function countSignaturesInBody(html) {
  const body = String(html || "");
  // Count only visible body occurrences (not JSON-LD / meta) — caller passes body fragment
  return (body.match(new RegExp(SIGN.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi")) || []).length;
}

function injectInvisibleWatermark(html, domain = "vialongevita.com") {
  const mark = [...domain].join(ZWSP);
  const comment = `<!-- vlv-wm:${mark} -->`;
  if (/<\/body>/i.test(html)) return html.replace(/<\/body>/i, `${comment}</body>`);
  return html + comment;
}

function endBoxes() {
  // No signature here — exactly one signature lives after the article body.
  return `<aside class="vlv-art-cta" data-vlv-art-cta="1">
<p><strong>Bezplatný výpočet Štíhlého talíře</strong> nebo domácí pohybové protokoly.</p>
<p><a href="/cs/predplatne#talir-demo">Spočítat můj talíř →</a>
· <a href="/cs/vialongevita/protokoly">Domácí protokoly →</a>
· <a href="/cs/predplatne">14 dní PRO za 49 Kč →</a></p>
</aside>
<aside class="vlv-art-method" data-vlv-art-method="1">
<h2>Metodika a ověřené zdroje</h2>
<p>Opíráme se o PubMed, WHO a NZIP.</p>
</aside>`;
}

function pubmedUrl(pmid) {
  const id = String(pmid || "").replace(/\D/g, "");
  if (!id) return "";
  return `https://pubmed.ncbi.nlm.nih.gov/${id}/`;
}

function studyListHtml(studies) {
  const studyLinks = (studies || [])
    .map((s) => {
      const pmid = String(s.pmid || "").replace(/\D/g, "");
      const href = pubmedUrl(pmid);
      if (!href) return "";
      const en = String(s.title || "Studie").replace(/</g, "&lt;");
      const cs = String(s.cs || s.csBlurb || "Odborná studie z PubMed").replace(/</g, "&lt;");
      return `<li><span class="vlv-study-cs">${cs}</span> — <a href="${href}" rel="noopener noreferrer">${en}</a> · <a href="${href}" rel="noopener noreferrer">PMID ${pmid}</a></li>`;
    })
    .filter(Boolean)
    .join("");
  return (
    studyLinks ||
    `<li><span class="vlv-study-cs">Doporučení WHO k pohybu dospělých</span> — <a href="https://www.who.int/news-room/fact-sheets/detail/physical-activity" rel="noopener noreferrer">WHO physical activity</a></li>
<li><span class="vlv-study-cs">Český národní zdravotní informační portál</span> — <a href="https://www.nzip.cz/" rel="noopener noreferrer">NZIP</a></li>`
  );
}

function jsonLdArticle(topic, slug, cover) {
  const image = `${ORIGIN}${cover || coverForRubrika(topic.rubrika)}`;
  const data = {
    "@context": "https://schema.org",
    "@type": ["Article", "MedicalWebPage"],
    headline: topic.title,
    inLanguage: "cs",
    isAccessibleForFree: true,
    mainEntityOfPage: `${ORIGIN}/cs/article/${slug}`,
    url: `${ORIGIN}/cs/article/${slug}`,
    image: [image],
    author: {
      "@type": "Organization",
      name: SIGN,
      url: ORIGIN,
    },
    publisher: {
      "@type": "Organization",
      name: BRAND,
      url: ORIGIN,
      logo: {
        "@type": "ImageObject",
        url: `${ORIGIN}/assets/vialongevita/logo-full-footer.svg`,
      },
    },
  };
  return `<script type="application/ld+json">${JSON.stringify(data)}</script>`;
}

async function httpOk(url) {
  try {
    if (!/^https:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/\d+\/$/.test(url) && !/^https:\/\/(www\.)?(who\.int|nzip\.cz)\//i.test(url)) {
      // Still allow WHO/NZIP fallbacks; PubMed must be exact form.
    }
    const r = await fetch(url, {
      method: "GET",
      headers: { "user-agent": "ViaLongeVitaEditorial/1.0 (+https://vialongevita.com)" },
      redirect: "follow",
    });
    return r.status >= 200 && r.status < 400;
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
    studies.push({ pmid, title, href: pubmedUrl(pmid) });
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

/** Czech blurbs for study list — one short sentence each. */
async function czechStudyBlurbs(env, studies) {
  if (!studies?.length) return studies || [];
  const list = studies.map((s, i) => `${i + 1}. PMID ${s.pmid}: ${s.title}`).join("\n");
  const prompt = `Ke každé studii napiš jeden krátký český popis (max 12 slov), spisovně, bez klišé.
Vrať přesně ${studies.length} řádků ve tvaru: N|český popis
Studie:
${list}`;
  const res = await callGemini(env, prompt, { temperature: 0.0, maxOutputTokens: 512 });
  const out = studies.map((s) => ({ ...s }));
  if (!res.ok) {
    return out.map((s) => ({ ...s, cs: "Odborná studie z PubMed" }));
  }
  const lines = String(res.text || "").split(/\n+/);
  for (const line of lines) {
    const m = line.match(/^\s*(\d+)\s*\|\s*(.+?)\s*$/);
    if (!m) continue;
    const idx = Number(m[1]) - 1;
    if (out[idx]) out[idx].cs = m[2].replace(/[<>]/g, "").slice(0, 120);
  }
  for (const s of out) {
    if (!s.cs) s.cs = "Odborná studie z PubMed";
  }
  return out;
}

/**
 * Czech Language Gate — Gemini temperature 0.0.
 * Spelling, cases, spaces; strip calques/clichés.
 */
const BROKEN_PERIOD_RELATIVE =
  /\.\s+(kter(?:ý|á|é|ou|ém|ého|ému|ým)|jak(?:ý|á|é|ou)|což|jenž|jež)(?=$|[\s,.;:!?])/i;
const FIRST_PERSON_SG =
  /\b(pustím|myslím|doporučuji|udělám|začnu|řeknu|napíšu|zkusím|cítím|vidím|chci|mohu|musím|dám|dám si|řekl jsem|rozhodl jsem)\b/i;
const SCENE_HEADING = /(?:<h2\b[^>]*>\s*)?Scéna\s*:/i;
const SITUATION_MARKERS =
  /večer|lednic|snídan|odpoledn|směn|kancelář|schody|nákup|obrazovk|talíř|chuť|hlad|probouz|únav|oběd|žízeň|hydrat|chlad|večeř|restaurac|výběr oběda|únava/i;

export function repairCzechArticleHtml(bodyHtml) {
  let out = String(bodyHtml || "");
  out = out.replace(/\.\s+(kter(?:ý|á|é|ou|ém|ého|ému|ým)|jak(?:ý|á|é|ou)|což|jenž|jež)(?=$|[\s,.;:!?])/gi, ", $1");
  out = out.replace(/\bA tak se rozhodl, že se pustím\b/gi, "A tak se rozhodl, že začne");
  out = out.replace(/\bpustím\b/gi, "začne");
  out = out.replace(/<h2\b([^>]*)>\s*Scéna:\s*/gi, "<h2$1>");
  out = out.replace(/\bnecítí žízně\b/gi, "necítí žízeň");
  return out;
}

export function czechArticleProblems(bodyHtml) {
  const html = String(bodyHtml || "");
  const text = plainText(html);
  const problems = [];
  if (BROKEN_PERIOD_RELATIVE.test(text) || /\.\s+kter/i.test(text) || /\.\s+jak[éeáý]/i.test(text)) {
    problems.push("broken_period_relative");
  }
  if (FIRST_PERSON_SG.test(text)) problems.push("first_person");
  if (SCENE_HEADING.test(html) || /Scéna:\s*Mýty/i.test(text)) problems.push("scene_heading");
  const first = html.match(/<p\b[^>]*>([\s\S]*?)<\/p>/i);
  const lead = first ? plainText(first[1]) : text;
  const sentences = lead
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
  const opening = sentences.slice(0, 3).join(" ");
  if (sentences.length < 2 || !SITUATION_MARKERS.test(opening)) problems.push("dry_definition_lead");
  return problems;
}

async function czechLanguageGate(env, bodyHtml) {
  const prompt = `Jsi Czech Language Gate pro magazín ${BRAND}.
Teplota logiky: pečlivá korektura (pravopis, pády, mezery mezi slovy).
Zakaž tečku před vztažným zájmenem: nesmí zůstat „pokrmy. které“, „talíř. který“, „důležitá. jaké jsou“. Spoj to čárkou.
Piš důsledně ve 3. osobě nebo v neosobním množném čísle (čtenář, lidé, doporučuje se). Zakaž 1. osobu jednotného čísla typu „pustím“, „myslím“, „doporučuji“.
První 2–3 věty musí popsat konkrétní situaci čtenáře (únava, večerní chutě, výběr oběda, chlad a žízeň). Zakaž suchou definici na začátku.
Nadpisy nesmí začínat „Scéna:“.
Odstraň anglické kalky a klišé: „v dnešní uspěchané době“, „závěrem lze říci“, „je důležité si uvědomit“, „ponořme se“, „klíčový faktor“.
První odstavec nech u konkrétní životní situace čtenáře (večer, lednice, kancelář, směna, oběd). Neměň ho na obecný úvod.
Zachovej jen <p> a <h2>. Žádné <html>, žádný markdown, žádný podpis ${SIGN} (ten doplní šablona).
Nepiš firmu, IČO, Fincloseapp, MedScopeGlobal.
Když text nejde použít, vrať přesně: REJECT
Jinak jen opravené HTML.

HTML:
${bodyHtml}`;

  const res = await callGemini(env, prompt, { temperature: 0.0, maxOutputTokens: 2048 });
  if (!res.ok) return res;
  let out = String(res.text || "")
    .replace(/^```html?\s*/i, "")
    .replace(/```$/i, "")
    .trim();
  if (!out || /^REJECT\b/i.test(out)) {
    return { ok: false, error: "Czech Language Gate: REJECT" };
  }
  if (!/<p[\s>]/i.test(out)) {
    return { ok: false, error: "Czech Language Gate: chybí odstavce" };
  }
  out = stripCliches(out);
  out = stripCliches(out);
  out = stripSignatures(out);
  out = repairCzechArticleHtml(out);
  const bad = containsForbidden(out);
  if (bad) return { ok: false, error: `Czech Language Gate: zakázaný výraz ${bad}` };
  const problems = czechArticleProblems(out);
  if (problems.length) {
    return { ok: false, error: `Czech Language Gate: ${problems.join(", ")}` };
  }
  return { ok: true, text: out };
}

function diversifySentences(html) {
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

function wrapArticleHtml(topic, bodyHtml, studies, coverOverride) {
  const slug = articleSlugForTopic(topic);
  const cover = coverOverride || coverForRubrika(topic.rubrika);
  const alt = escapeAttr(coverAltCs(topic.title, topic.rubrika));
  const coverAbs = `${ORIGIN}${cover}`;
  let body = stripDuplicateTitleH2(bodyHtml, topic.title);
  body = stripSignatures(body);
  body = `${body}\n<p class="vlv-art-sign" data-vlv-sign="1"><em>${SIGN}</em></p>`;

  const sources = studyListHtml(studies);
  const ld = jsonLdArticle(topic, slug, cover);
  const deskLabel =
    {
      vyziva: "Výživa a Štíhlý talíř",
      jidlo: "Výživa a Štíhlý talíř",
      spanek: "Spánek",
      pohyb: "Pohyb",
      starnuti: "Zdravé stárnutí",
      prevence: "Prevence",
      aktuality: "Aktuality",
    }[String(topic.rubrika || "").toLowerCase()] || "Magazín";

  let html = `<!doctype html>
<html lang="cs" data-site="vialongevita" data-vlv-editorial="1" data-vlv-rubrika="${escapeAttr(topic.rubrika || "")}">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${topic.title} | ${BRAND}</title>
<meta name="description" content="${escapeAttr(topic.title)}"/>
<link rel="canonical" href="${ORIGIN}/cs/article/${slug}"/>
<meta name="publisher" content="${SIGN}"/>
<meta property="og:type" content="article"/>
<meta property="og:title" content="${escapeAttr(topic.title)}"/>
<meta property="og:description" content="${escapeAttr(topic.title)}"/>
<meta property="og:url" content="${ORIGIN}/cs/article/${slug}"/>
<meta property="og:image" content="${coverAbs}"/>
<meta property="og:image:alt" content="${alt}"/>
<meta name="twitter:card" content="summary_large_image"/>
<meta name="twitter:image" content="${coverAbs}"/>
${ld}
<script src="/assets/js/content-guard.js" defer></script>
<style>
body{margin:0;background:#f6f1e7;color:#1c140c;font:18px/1.55 Georgia,"Times New Roman",serif}
main{max-width:44rem;margin:auto;padding:2rem 1.25rem 3rem}
h1{font:600 clamp(1.7rem,4vw,2.2rem)/1.2 Georgia,serif;margin:0 0 1rem}
h2{font:600 1.2rem/1.3 Georgia,serif;margin:1.4rem 0 .55rem}
p{margin:0 0 1rem}
.vlv-kicker{font:.72rem/1.2 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#8a6a2f}
.vlv-article-hero{margin:0 0 1.25rem;aspect-ratio:16/9;overflow:hidden;background:#e8e0d2}
.vlv-article-hero img{display:block;width:100%;height:100%;object-fit:cover}
.vlv-art-cta,.vlv-art-method{margin:1.5rem 0;padding:1.05rem 1rem;border:1px solid #d9cbb6;background:#fffdf8}
.vlv-art-sign{margin:1.1rem 0 0;color:#5a4a36;font-size:.95rem}
.vlv-study-cs{font-weight:600}
a{color:#8a6a2f}
</style>
</head>
<body class="article-reading-page">
<main class="vlv-article-main" data-vlv-article="1">
<p class="vlv-kicker">${BRAND} · ${deskLabel}</p>
<div class="vlv-article-hero" data-vlv-cover="1"><img src="${cover}" alt="${alt}" width="960" height="540" loading="lazy" decoding="async"/></div>
<h1>${topic.title}</h1>
<article>
${body}
<h2>Odkazy na studie</h2>
<ul>${sources}</ul>
${endBoxes()}
</article>
</main>
</body>
</html>`;

  html = injectInvisibleWatermark(html);
  return { slug, html, cover, rubrika: topic.rubrika || "" };
}

const SITUATION_LEADS = {
  vyziva:
    "Je čtvrtek, krátce po deváté večer, a stojíte u otevřené lednice, přestože večeře byla před necelými dvěma hodinami. Odpoledne v kanceláři stačila káva a něco sladkého k počítači, teď se hlad hlásí znovu. Než přijde vysvětlení ze studií, pojmenujme tenhle okamžik tak, jak ho znáte z vlastního týdne.",
  jidlo:
    "Je čtvrtek, krátce po deváté večer, a stojíte u otevřené lednice, přestože večeře byla před necelými dvěma hodinami. Odpoledne v kanceláři stačila káva a něco sladkého k počítači, teď se hlad hlásí znovu. Než přijde vysvětlení ze studií, pojmenujme tenhle okamžik tak, jak ho znáte z vlastního týdne.",
  spanek:
    "Budík zazvonil v půl šesté, směna začíná brzy, a v jedenáct jste ještě leželi s telefonem v ruce. Ráno je hlava těžká a odpoledne se oči zavírají nad klávesnicí. Než se dostaneme k tomu, co o spánku říkají data, začněme u téhle noci.",
  pohyb:
    "Výtah je blíž než schody a po cestě z práce už nezbývá chuť na procházku kolem domu. Večer sedíte v křesle a kolena připomínají, že dnešní pohyb byla jen cesta k autu. Než přijde doporučení k síle a rovnováze, zůstaňme u tohoto obyčejného dne.",
  starnuti:
    "V neděli odpoledne zvedáte nákup do schodů a všimnete si, že taška je těžší než loni. Večer u obrazovky přemýšlíte, jestli je únava jen z týdne, nebo už z věku. Než otevřeme studie o zdravém stárnutí, začněme u tohoto schodiště.",
  prevence:
    "V čekárně listujete mobilem a odkládáte prohlídku, kterou jste si slíbili už na jaře. Doma večer říkáte, že na prevenci bude čas příští měsíc. Než přijdou čísla a doporučené intervaly, zastavme se u tohoto odkladu.",
  aktuality:
    "V úterý večer, po obyčejné večeři, otevřete lednici ještě jednou, protože den v práci neskončil tak, jak jste ráno chtěli. Na stole zbyla káva z odpoledne a chuť na sladké se vrací s únavou. Než přejdeme ke zdrojům, začněme u této kuchyně.",
};

/** First three sentences stay in a concrete reader situation before the science. */
export function ensureReaderSituationLead(bodyHtml, rubrika) {
  const html = String(bodyHtml || "");
  const first = html.match(/<p\b[^>]*>([\s\S]*?)<\/p>/i);
  const text = first ? first[1].replace(/<[^>]+>/g, " ") : "";
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (sentences.length >= 2 && SITUATION_MARKERS.test(sentences.slice(0, 3).join(" "))) return html;
  const key = String(rubrika || "").toLowerCase();
  const lead = SITUATION_LEADS[key] || SITUATION_LEADS.aktuality;
  return `<p>${lead}</p>\n${html}`;
}

async function insertSocialDraftsD1(env, article) {
  const db = env?.GROWTH_DB;
  if (!db || !article?.slug) return 0;
  let inserted = 0;
  for (const draft of socialDraftsForArticle({
    slug: article.slug,
    title: article.title,
    rubrika: article.rubrika || "",
  })) {
    const result = await db
      .prepare(
        `INSERT OR IGNORE INTO social_drafts (id, project_id, article_slug, article_title, kind, body_text, status)
         VALUES (?, ?, ?, ?, ?, ?, 'draft')`
      )
      .bind(crypto.randomUUID(), "vialongevita", article.slug, article.title || article.slug, draft.kind, draft.body_text)
      .run();
    if (Number(result.meta?.changes || 0) > 0) inserted += 1;
  }
  return inserted;
}

async function notifyGrowthArticle(env, article) {
  if (!article?.slug) return;
  const payload = {
    project_id: "vialongevita",
    slug: article.slug,
    title: article.title,
    rubrika: article.rubrika || "",
  };
  try {
    await insertSocialDraftsD1(env, article);
  } catch {
    /* D1 insert is best-effort; publishing must not fail. */
  }
  const secret = String(env?.GROWTH_INGEST_SECRET || env?.ADMIN_SECRET || "").trim();
  const body = JSON.stringify(payload);
  if (env?.GROWTH) {
    try {
      await env.GROWTH.fetch("https://vialongevita-growth/api/articles", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(secret ? { authorization: `Bearer ${secret}` } : {}),
          "x-vlv-growth-internal": "pay",
        },
        body,
      });
    } catch {
      /* service binding optional */
    }
  }
  const base = String(env?.GROWTH_ENGINE_URL || "").trim().replace(/\/$/, "");
  if (!base || !secret) return;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 2500);
  try {
    await fetch(`${base}/api/articles`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${secret}`,
      },
      body,
      signal: ctrl.signal,
    });
  } catch {
    /* Growth drafts are optional. Publishing must not wait on them. */
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Deterministic + polish gate before KV write.
 * On failure: attempt one repair pass, then refuse save.
 */
async function validateAndPolishArticle(env, topic, bodyHtml, studies) {
  let   body = stripDuplicateTitleH2(bodyHtml, topic.title);
  body = stripSignatures(body);
  body = stripCliches(body);
  body = stripCliches(body);
  body = diversifySentences(body);
  body = repairCzechArticleHtml(body);
  body = ensureReaderSituationLead(body, topic.rubrika);

  const gate = await czechLanguageGate(env, body);
  if (!gate.ok) return gate;
  body = stripDuplicateTitleH2(gate.text, topic.title);
  body = stripSignatures(body);
  body = repairCzechArticleHtml(body);
  body = ensureReaderSituationLead(body, topic.rubrika);
  const czechProblems = czechArticleProblems(body);
  if (czechProblems.length) {
    return { ok: false, error: `Czech Language Gate: ${czechProblems.join(", ")}` };
  }

  const coverPick = await pickCoverForRubrika(env, topic.rubrika);
  let { slug, html, cover, rubrika } = wrapArticleHtml(topic, body, studies, coverPick);

  const problems = [];
  // h2 == h1 inside article
  const h1 = normHeading(topic.title);
  for (const m of html.matchAll(/<article[\s\S]*?<h2\b[^>]*>([\s\S]*?)<\/h2>/gi)) {
    /* first pass ignore */
  }
  const articleMatch = html.match(/<article[^>]*>([\s\S]*?)<\/article>/i);
  const articleInner = articleMatch ? articleMatch[1] : html;
  for (const m of articleInner.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi)) {
    const t = normHeading(m[1]);
    if (t === h1) problems.push("h2=h1");
  }
  // signature exactly 1× in article body (not counting meta/JSON-LD in head)
  const sigInArticle = countSignaturesInBody(articleInner);
  if (sigInArticle !== 1) problems.push(`signature_count=${sigInArticle}`);

  // studies: czech blurb + valid pubmed URL
  for (const s of studies || []) {
    const href = pubmedUrl(s.pmid);
    if (!href || !/^https:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/\d+\/$/.test(href)) {
      problems.push(`bad_pubmed_${s.pmid}`);
    }
    if (!s.cs || String(s.cs).length < 8) problems.push(`missing_cs_${s.pmid}`);
    if (!html.includes(href)) problems.push(`href_missing_${s.pmid}`);
    if (!new RegExp(`vlv-study-cs[^>]*>[^<]{8,}`).test(html)) {
      /* checked globally below */
    }
  }
  if ((studies || []).length && !/<span class="vlv-study-cs">[^<]{8,}/.test(html)) {
    problems.push("missing_czech_study_blurbs");
  }

  // forbidden public strings
  if (/Al\s*Synaptica|06024963|\bIČO\b|Fincloseapp|MedScopeGlobal/i.test(html)) {
    problems.push("forbidden_brand_or_ico");
  }
  const bad = containsForbidden(html);
  if (bad) problems.push(`forbidden:${bad}`);

  // JSON-LD parse
  const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/i);
  if (!ld) problems.push("missing_jsonld");
  else {
    try {
      const data = JSON.parse(ld[1]);
      const types = Array.isArray(data["@type"]) ? data["@type"] : [data["@type"]];
      if (!types.includes("Article") && !types.includes("MedicalWebPage")) problems.push("jsonld_type");
      if (data?.author?.name !== SIGN) problems.push("jsonld_author");
      if (data?.author?.url !== "https://vialongevita.com") problems.push("jsonld_author_url");
    } catch {
      problems.push("jsonld_parse");
    }
  }

  if (problems.length) {
    // One repair: re-strip h2/sign and re-wrap
    body = stripDuplicateTitleH2(body, topic.title);
    body = stripSignatures(body);
    ({ slug, html, cover, rubrika } = wrapArticleHtml(topic, body, studies, coverPick));
    const article2 = (html.match(/<article[^>]*>([\s\S]*?)<\/article>/i) || [])[1] || "";
    const probs2 = [];
    for (const m of article2.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi)) {
      if (normHeading(m[1]) === h1) probs2.push("h2=h1");
    }
    if (countSignaturesInBody(article2) !== 1) probs2.push("signature");
    if (/Al\s*Synaptica|06024963|\bIČO\b|Fincloseapp|MedScopeGlobal/i.test(html)) probs2.push("forbidden");
    if (probs2.length) {
      return { ok: false, error: `validateAndPolishArticle: ${problems.concat(probs2).join(", ")}` };
    }
  }

  // Live HTTP check for pubmed links in HTML
  const hrefs = [...html.matchAll(/href="(https:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/\d+\/)"/g)].map((m) => m[1]);
  for (const href of hrefs) {
    if (!(await httpOk(href))) {
      return { ok: false, error: `Studie bez HTTP OK: ${href}` };
    }
  }

  return { ok: true, slug, html, body, cover, rubrika };
}

async function validateStudyLinks(studies) {
  const ok = [];
  for (const s of studies || []) {
    const href = pubmedUrl(s.pmid);
    if (href && (await httpOk(href))) ok.push({ ...s, href });
  }
  return ok;
}

/**
 * Core publish job — call from cron (after random offset) or manual admin trigger.
 * opts.topicId / opts.slug — force a topic (KV rewrite).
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

  let resolved =
    (opts.topicId && findTopicById(String(opts.topicId))) ||
    pickTopic(Date.now());
  if (opts.slug === "vlv-prot-talir-03-obed-v-restauraci-a-hubnuti-jak-to-skloubit-bez-vazeni" || opts.topicId === "prot-talir-03") {
    resolved = findTopicById("prot-talir-03") || resolved;
  }

  const studiesRaw = await pubmedStudies(resolved.pubmed, 4);
  const studiesOk = await validateStudyLinks(studiesRaw);
  if (studiesOk.length < 1) {
    const whoOk = await httpOk("https://www.who.int/news-room/fact-sheets/detail/physical-activity");
    if (!whoOk) {
      return { ok: false, error: "Žádný ověřený zdroj (HTTP 200) — článek neuložen." };
    }
  }

  const studies = await czechStudyBlurbs(env, studiesOk.length ? studiesOk : studiesRaw);

  const studyBrief = studies
    .slice(0, 5)
    .map((s, i) => `${i + 1}. ${s.title} (PMID ${s.pmid}: ${pubmedUrl(s.pmid)})`)
    .join("\n");

  const prompt = `Napiš vzdělávací článek v prosté spisovné češtině pro magazín ${BRAND}.
Značka: ${BRAND}.
Zakázaná slova: MediFlow, ViaLongeVita Flow, PWA, Mifflin, deficit; žádná firma, IČO, Fincloseapp, MedScopeGlobal.
Téma: ${resolved.title}
Úhel: ${resolved.angle}
Studie (cituj přirozeně):
${studyBrief || "WHO physical activity + NZIP prevence"}
Požadavky:
- Střídej délku vět. Odstavce 3–4 věty.
- První 2–3 věty úvodu vycházejí z konkrétní životní situace čtenáře (únava, večerní chutě, výběr oběda, večer u lednice, odpoledne v kanceláři). Teprve potom přijde vědecké vysvětlení. Žádná suchá definice na začátku.
- Piš ve 3. osobě nebo neosobně. Žádná 1. osoba typu „pustím“.
- Žádná tečka před vztažným zájmenem („pokrmy. které“).
- Nadpisy bez „Scéna:“.
- Žádná klišé: „v dnešní uspěchané době“, „závěrem lze říci“, „je důležité si uvědomit“, „ponořme se“, „klíčový faktor“.
- Neopakuj titulek jako <h2>.
- Nevkládej podpis ${SIGN}.
- Vrať jen HTML: <p>…</p> a případně <h2>…</h2> (jiný než titulek). Bez <html>.`;

  const gen = await callGemini(env, prompt);
  if (!gen.ok) return gen;

  let body = stripCliches(gen.text);
  body = stripDuplicateTitleH2(body, resolved.title);
  body = stripSignatures(body);
  const bad = containsForbidden(body + resolved.title);
  if (bad) return { ok: false, error: `Zakázaný výraz: ${bad}` };

  const polished = await validateAndPolishArticle(env, resolved, body, studies);
  if (!polished.ok) return polished;

  const { slug, html, cover, rubrika } = polished;
  const coverPath = cover || coverForRubrika(resolved.rubrika);
  const record = {
    slug,
    title: resolved.title,
    locale: "cs",
    rubrika: rubrika || resolved.rubrika || "vyziva",
    cover: coverPath,
    topicId: resolved.id,
    publishedAt: new Date().toISOString(),
    proofreader: "czech-language-gate",
    signature: SIGN,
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
  list = [
    {
      slug,
      title: resolved.title,
      publishedAt: record.publishedAt,
      locale: "cs",
      rubrika: record.rubrika,
      cover: coverPath,
    },
    ...list.filter((x) => x.slug !== slug),
  ].slice(0, 200);
  await env.ACCESS.put(LIST_KEY, JSON.stringify(list));
  try {
    await notifyGrowthArticle(env, record);
  } catch {
    /* ignore */
  }
  return { ok: true, slug, title: resolved.title, rubrika: record.rubrika, cover: coverPath, proofreader: true };
}

/** Read articles:list (+ hydrate cover/rubrika from article:<slug> when missing). */
export async function listKvArticles(env) {
  if (!env?.ACCESS) return [];
  let list = [];
  try {
    list = JSON.parse((await env.ACCESS.get(LIST_KEY)) || "[]");
    if (!Array.isArray(list)) list = [];
  } catch {
    return [];
  }
  const out = [];
  for (const row of list) {
    if (!row || !row.slug) continue;
    let rubrika = row.rubrika || "";
    let cover = row.cover || "";
    let title = row.title || row.slug;
    let publishedAt = row.publishedAt || row.published_at || "";
    if (!rubrika || !cover) {
      try {
        const raw = await env.ACCESS.get(`article:${row.slug}`);
        if (raw) {
          const rec = JSON.parse(raw);
          rubrika = rubrika || rec.rubrika || "";
          cover = cover || rec.cover || "";
          title = title || rec.title || row.slug;
          publishedAt = publishedAt || rec.publishedAt || "";
        }
      } catch {
        /* keep list row */
      }
    }
    if (!rubrika && /talir|vyziva|jidlo|obed|hubnut/.test(row.slug)) rubrika = "vyziva";
    cover = cover || coverForRubrika(rubrika);
    out.push({
      slug: row.slug,
      title,
      rubrika: rubrika || "aktuality",
      cover,
      publishedAt,
      locale: row.locale || "cs",
      url: `${ORIGIN}/cs/article/${row.slug}`,
    });
  }
  out.sort((a, b) => String(b.publishedAt || "").localeCompare(String(a.publishedAt || "")));
  return out;
}

/**
 * Patch stored KV HTML + list: cover image, og:image, JSON-LD image, rubrika.
 * Does not call Gemini — safe for live rewrite of media/meta.
 */
export async function patchKvArticlesMedia(env, { slug } = {}) {
  if (!env?.ACCESS) return { ok: false, error: "KV ACCESS chybí" };
  const list = await listKvArticles(env);
  const targets = slug ? list.filter((a) => a.slug === slug) : list;
  if (slug && !targets.length) {
    // Still try direct key
    const raw = await env.ACCESS.get(`article:${slug}`);
    if (!raw) return { ok: false, error: `article:${slug} nenalezen` };
    targets.push({ slug });
  }
  const patched = [];
  for (const item of targets) {
    const key = `article:${item.slug}`;
    let raw = await env.ACCESS.get(key);
    if (!raw) continue;
    let record;
    try {
      record = JSON.parse(raw);
    } catch {
      continue;
    }
    let rubrika = record.rubrika || item.rubrika || "";
    if (!rubrika && /talir|vyziva|jidlo|obed|hubnut/.test(item.slug)) rubrika = "vyziva";
    if (item.slug === "vlv-prot-talir-03-obed-v-restauraci-a-hubnuti-jak-to-skloubit-bez-vazeni") {
      rubrika = "vyziva";
    }
    rubrika = rubrika || "vyziva";
    const cover = coverForRubrika(rubrika);
    const title = record.title || item.title || item.slug;
    const alt = escapeAttr(coverAltCs(title, rubrika));
    const coverAbs = `${ORIGIN}${cover}`;
    let html = String(record.html || "");
    if (!html) continue;

    // Hero cover at start of main
    if (!/data-vlv-cover="1"/.test(html)) {
      const hero = `<div class="vlv-article-hero" data-vlv-cover="1"><img src="${cover}" alt="${alt}" width="960" height="540" loading="lazy" decoding="async"/></div>`;
      if (/<p class="vlv-kicker"[^>]*>[\s\S]*?<\/p>/i.test(html)) {
        html = html.replace(/(<p class="vlv-kicker"[^>]*>[\s\S]*?<\/p>)/i, `$1\n${hero}`);
      } else if (/<h1\b/i.test(html)) {
        html = html.replace(/<h1\b/i, `${hero}\n<h1`);
      } else {
        html = html.replace(/<main[^>]*>/i, (m) => `${m}\n${hero}`);
      }
    } else {
      html = html.replace(
        /<div class="vlv-article-hero"[^>]*>[\s\S]*?<\/div>/i,
        `<div class="vlv-article-hero" data-vlv-cover="1"><img src="${cover}" alt="${alt}" width="960" height="540" loading="lazy" decoding="async"/></div>`
      );
    }

    // og:image / twitter
    if (/property="og:image"/i.test(html)) {
      html = html.replace(/<meta property="og:image" content="[^"]*"/i, `<meta property="og:image" content="${coverAbs}"`);
    } else {
      html = html.replace(/<\/head>/i, `<meta property="og:image" content="${coverAbs}"/>\n<meta property="og:image:alt" content="${alt}"/>\n</head>`);
    }
    if (/name="twitter:image"/i.test(html)) {
      html = html.replace(/<meta name="twitter:image" content="[^"]*"/i, `<meta name="twitter:image" content="${coverAbs}"`);
    } else {
      html = html.replace(/<\/head>/i, `<meta name="twitter:card" content="summary_large_image"/>\n<meta name="twitter:image" content="${coverAbs}"/>\n</head>`);
    }

    // JSON-LD image
    html = html.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/i, (full, json) => {
      try {
        const data = JSON.parse(json);
        data.image = [coverAbs];
        return `<script type="application/ld+json">${JSON.stringify(data)}</script>`;
      } catch {
        return full;
      }
    });

    // Ensure rubrika attribute + desk kicker
    html = html.replace(/data-vlv-rubrika="[^"]*"/i, `data-vlv-rubrika="${escapeAttr(rubrika)}"`);
    if (!/data-vlv-rubrika=/.test(html)) {
      html = html.replace(/<html\b/i, `<html data-vlv-rubrika="${escapeAttr(rubrika)}"`);
    }

    record.rubrika = rubrika;
    record.cover = cover;
    record.html = html;
    await env.ACCESS.put(key, JSON.stringify(record));
    patched.push({ slug: item.slug, rubrika, cover });
  }

  // Refresh list index
  let listRaw = [];
  try {
    listRaw = JSON.parse((await env.ACCESS.get(LIST_KEY)) || "[]");
    if (!Array.isArray(listRaw)) listRaw = [];
  } catch {
    listRaw = [];
  }
  const bySlug = new Map(patched.map((p) => [p.slug, p]));
  listRaw = listRaw.map((row) => {
    const p = bySlug.get(row.slug);
    if (!p) return row;
    return { ...row, rubrika: p.rubrika, cover: p.cover };
  });
  await env.ACCESS.put(LIST_KEY, JSON.stringify(listRaw));
  return { ok: true, patched: patched.length, items: patched };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function shouldRunEditorialToday(date = new Date()) {
  const d = date.getUTCDay();
  return d === 1 || d === 3 || d === 5;
}

export async function scheduleEditorialCron(event, env, ctx) {
  const now = new Date(event?.scheduledTime || Date.now());
  if (!shouldRunEditorialToday(now)) return { skipped: true, reason: "not_mwf" };
  const offsetMs = Math.floor(Math.random() * 20 * 60 * 1000);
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
