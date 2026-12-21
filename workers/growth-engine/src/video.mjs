/**
 * Viral video scenarios for the growth cockpit.
 * Public copy uses ViaLongeVita only.
 */

const STYLES = {
  mytus_fakt: "mýtus vs. fakt",
  emocionalni_pribeh: "emoční příběh",
  rychly_tip: "rychlý tip",
};

const PLATFORMS = {
  tiktok: "TikTok",
  reels: "Reels",
  shorts: "Shorts",
};

export const VIDEO_NETWORKS = ["tiktok", "reels", "shorts", "pinterest", "x"];

export const BURN_TOPIC_PLACEHOLDER = "Např. 3 a.m. breakup loop release nebo 21-day RAS wish ritual (EN)...";
export const VLV_TOPIC_PLACEHOLDER = "Vyber článek z magazínu nebo napiš téma (např. Večerní chutě po 40. roce)...";

export const BURN_TOPIC_CHIPS = [
  { kind: "pain", topic: "3 a.m. overthinking & breakup pain", label: "🔥 Burn: 3 a.m. overthinking & breakup pain" },
  { kind: "pain", topic: "Secret you can't tell anyone (60s release)", label: "🔥 Burn: Secret you can't tell anyone (60s release)" },
  { kind: "wish", topic: "21-day RAS lock to attract what you want", label: "🌱 Wish: 21-day RAS lock to attract what you want" },
  { kind: "wish", topic: "New Year 2027 reset + 1 real tree planted", label: "🌱 Wish: New Year 2027 reset + 1 real tree planted" },
];

export function videoFactoryHelp(projectId) {
  if (String(projectId) === "burnorwish") {
    return "Scénář se uloží do kokpitu a do fronty Video Studia. Veřejný text vede na burnorwish.com. Jazyk videa: angličtina (EN).";
  }
  return "Scénář se uloží do kokpitu a do fronty Video Studia. Veřejný text zůstává u značky ViaLongeVita. Jazyk videa: čeština (CZ).";
}

export function inferBurnKind(text) {
  const value = String(text || "").toLowerCase();
  if (/\bwish\b|ras lock|tree planted|new year|space b/.test(value)) return "wish";
  if (/overthinking|breakup|secret you|space a|\bburn\b/.test(value)) return "pain";
  return "";
}

export function nextBurnChip(previous) {
  const want = inferBurnKind(previous) === "pain" ? "wish" : "pain";
  return BURN_TOPIC_CHIPS.find((chip) => chip.kind === want) || BURN_TOPIC_CHIPS[0];
}

export function parseMagazineRss(xml) {
  const items = [];
  for (const match of String(xml || "").matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const block = match[1];
    const title = decodeXml((block.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || "")
      .replace(/<!\[CDATA\[|\]\]>/g, "")
      .trim();
    const url = decodeXml((block.match(/<link>([\s\S]*?)<\/link>/) || [])[1] || "").trim();
    const pub = ((block.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1] || "").trim();
    if (!title || !/^https?:\/\//i.test(url)) continue;
    const slug = (url.match(/\/article\/([^/?#]+)/) || [])[1] || "";
    const publishedAt = Number.isNaN(Date.parse(pub)) ? "" : new Date(pub).toISOString();
    items.push({ title, url, slug, publishedAt, mentions: 0 });
  }
  items.sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)));
  return items;
}

export function countArticleMentions(html) {
  const counts = new Map();
  for (const match of String(html || "").matchAll(/\/cs\/article\/[a-z0-9-]+/g)) {
    counts.set(match[0], (counts.get(match[0]) || 0) + 1);
  }
  return counts;
}

export function withMentions(articles, counts) {
  return (articles || []).map((row) => {
    const path = (String(row.url || "").match(/\/cs\/article\/[a-z0-9-]+/) || [])[0] || "";
    return { ...row, mentions: counts.get(path) || 0 };
  });
}

export function isProtocolArticle(article) {
  const slug = String(article?.slug || "").toLowerCase();
  const title = String(article?.title || "").toLowerCase();
  const url = String(article?.url || "").toLowerCase();
  return slug.includes("-prot") || slug.startsWith("prot-") || title.includes("protokol") || url.includes("/protokol");
}

export function strongestProtocol(articles) {
  const rows = (articles || []).filter((row) => row?.title && row?.url);
  const protocols = rows.filter(isProtocolArticle);
  const pool = protocols.length ? protocols : rows;
  if (!pool.length) return null;
  return [...pool].sort((a, b) => {
    const byMentions = Number(b.mentions || 0) - Number(a.mentions || 0);
    if (byMentions) return byMentions;
    return String(b.publishedAt || "").localeCompare(String(a.publishedAt || ""));
  })[0];
}

function decodeXml(value) {
  return String(value || "")
    .replace(/<!\[CDATA\[|\]\]>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;|&apos;/g, "'");
}

export function parseNetworks(raw) {
  const values = Array.isArray(raw)
    ? raw
    : String(raw || "")
        .split(/[,\s]+/)
        .map((item) => item.trim().toLowerCase())
        .filter(Boolean);
  const picked = [...new Set(values.filter((item) => VIDEO_NETWORKS.includes(item)))];
  return picked.length ? picked : ["tiktok", "reels", "shorts"];
}

export function defaultMetricoolBlogId(projectId) {
  return String(projectId) === "burnorwish" ? "burnorwish" : "vialongevita";
}

export function queueScenario(row) {
  let networks = [];
  try {
    networks = parseNetworks(JSON.parse(row.networks_json || "[]"));
  } catch {
    networks = parseNetworks(row.platform || "");
  }
  return {
    id: row.id,
    project_id: row.project_id,
    topic: row.topic || "",
    article_slug: row.article_slug || "",
    article_url: row.article_url || "",
    style: row.style || "",
    length_s: Number(row.length_s || 30),
    voice: row.voice || "",
    platform: row.platform || "",
    scenario_text: row.scenario_text || "",
    status: row.status || "draft",
    metricool_blog_id: row.metricool_blog_id || defaultMetricoolBlogId(row.project_id),
    networks,
    created_at: row.created_at || "",
  };
}

export function normalizeVideoInput(raw) {
  const styleKey = String(raw?.style || "rychly_tip");
  const platformKey = String(raw?.platform || "tiktok").toLowerCase();
  const length = Number(raw?.length_s || raw?.length || 30);
  return {
    topic: String(raw?.topic || "").trim(),
    article_url: String(raw?.article_url || raw?.articleUrl || "").trim(),
    article_slug: String(raw?.article_slug || raw?.slug || "").trim(),
    style: STYLES[styleKey] ? styleKey : "rychly_tip",
    length_s: [15, 30, 60].includes(length) ? length : 30,
    voice: String(raw?.voice || "klidný ženský hlas").trim().slice(0, 80),
    platform: PLATFORMS[platformKey] ? platformKey : "tiktok",
  };
}

export function burnorwishVideoScenarioText(input) {
  const spec = normalizeVideoInput({ ...input, length_s: input?.length_s || 60 });
  const title = spec.topic || spec.article_slug || "Burn or Wish";
  const requested = input?.kind === "pain" || input?.kind === "wish" ? input.kind : inferBurnKind(title);
  let pain;
  if (requested) pain = requested === "pain";
  else {
    const slug = spec.article_slug || title;
    let hash = 0;
    for (const ch of String(slug)) hash = (hash + ch.charCodeAt(0)) % 2;
    pain = hash === 0;
  }
  if (pain) {
    return `Video Factory script, ${spec.length_s} s. Space A.
Topic: ${title}

0–2 s: Stop carrying ${title}.
2–50 s: 60-second sensory burn — breath, hold, fire canvas, ash. Zero-trace shred. Nothing private is stored.
Close: One real tree via Tree-Nation. Open burnorwish.com and choose Space A.`;
  }
  return `Video Factory script, ${spec.length_s} s. Space B.
Topic: ${title}

0–2 s: Your RAS needs a sensory lock before this wish can stick.
2–50 s: Present-tense wish. Seed visual. 21-day neuro-sensory practice.
Close: One real tree via Tree-Nation. Open burnorwish.com and choose Space B.`;
}

export function videoScenarioText(input) {
  if (String(input?.project_id || "") === "burnorwish") return burnorwishVideoScenarioText(input);
  const spec = normalizeVideoInput(input);
  const title = spec.topic || spec.article_slug || "nové téma redakce";
  const link = spec.article_url || (spec.article_slug ? `vialongevita.com/cs/article/${spec.article_slug}` : "vialongevita.com/cs");
  const styleLabel = STYLES[spec.style];
  const platformLabel = PLATFORMS[spec.platform];
  const hook =
    spec.style === "mytus_fakt"
      ? "Mýtus: stačí jeden doplněk. Fakt: nejdřív spánek, talíř a chůze."
      : spec.style === "emocionalni_pribeh"
        ? "Je večer, kuchyň svítí a únava po práci ještě neskončila."
        : "Jeden konkrétní krok, který zvládnete ještě dnes.";
  return `Scénář ${platformLabel}, ${spec.length_s} s. Styl: ${styleLabel}. Hlas: ${spec.voice}.
Téma: ${title}

0–3 s: ${hook}
${spec.length_s === 15 ? "3–12 s" : spec.length_s === 60 ? "3–45 s" : "3–22 s"}: Jedna věcná věta k tématu, bez slibu zázraku. Ukázat běžný den, ne graf.
Závěr: „Celý text je na ${link}. ViaLongeVita.“
Odkaz: ${link}`;
}

export async function postVideoWebhook(env, payload) {
  const url = String(env?.VIDEO_FACTORY_WEBHOOK_URL || "").trim();
  if (!url) return { ok: true, skipped: true, status: "uloženo v kokpitu" };
  const headers = { "content-type": "application/json" };
  const key = String(env?.VIDEO_FACTORY_API_KEY || "").trim();
  if (key) headers.authorization = `Bearer ${key}`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const detail = await res.text();
      return { ok: false, status: "webhook_error", error: `Webhook ${res.status}: ${detail.slice(0, 180)}` };
    }
    return { ok: true, status: "odesláno" };
  } catch (error) {
    return { ok: false, status: "webhook_error", error: error instanceof Error ? error.message : "webhook selhal" };
  }
}
