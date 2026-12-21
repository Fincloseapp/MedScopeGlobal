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
  const slug = spec.article_slug || title;
  let hash = 0;
  for (const ch of String(slug)) hash = (hash + ch.charCodeAt(0)) % 2;
  const pain = hash === 0;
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
