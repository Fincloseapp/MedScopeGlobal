import type { BrandConfig, HookCard, RitualMode } from "../types";

export type AiEndpoint = {
  url: string;
  model: string;
  key: string;
  provider: "groq" | "openai";
};

export function resolveAiEndpoint(env: NodeJS.ProcessEnv = process.env): AiEndpoint | null {
  const key = (env.AI_API_KEY || env.GROQ_API_KEY || env.OPENAI_API_KEY || "").trim();
  if (!key) return null;
  const baseRaw = (env.AI_BASE_URL || env.OPENAI_BASE_URL || "").trim();
  const groq = /groq/i.test(baseRaw) || key.startsWith("gsk_");
  const base = (baseRaw || (groq ? "https://api.groq.com/openai/v1" : "https://api.openai.com/v1")).replace(/\/$/, "");
  const model = env.AI_MODEL || (groq ? "llama-3.3-70b-versatile" : "gpt-4o-mini");
  return {
    url: `${base}/chat/completions`,
    model,
    key,
    provider: groq ? "groq" : "openai",
  };
}

function extractJsonArray(content: string): unknown {
  const start = content.indexOf("[");
  const end = content.lastIndexOf("]");
  if (start < 0 || end <= start) throw new Error("AI response had no JSON array");
  return JSON.parse(content.slice(start, end + 1)) as unknown;
}

function asMode(value: unknown): RitualMode | undefined {
  return value === "confession" || value === "wish" ? value : undefined;
}

function parseCards(value: unknown): HookCard[] {
  if (!Array.isArray(value)) throw new Error("AI JSON was not an array");
  return value.map((item, index) => {
    if (!item || typeof item !== "object") throw new Error(`AI hook ${index} was not an object`);
    const record = item as Record<string, unknown>;
    const text = (key: string) => (typeof record[key] === "string" ? record[key].trim() : "");
    const hook = text("hook");
    const tension = text("tension");
    const payoff = text("payoff");
    const typed = text("typed");
    if (!hook || !tension || !payoff || !typed) throw new Error(`AI hook ${index} missed a field`);
    const highlights = Array.isArray(record.highlights)
      ? record.highlights.filter((entry): entry is string => typeof entry === "string" && entry.trim().length > 0)
      : [];
    const hashtags = Array.isArray(record.hashtags)
      ? record.hashtags.filter((entry): entry is string => typeof entry === "string" && entry.trim().length > 0)
      : [];
    return {
      hook,
      tension,
      payoff,
      typed,
      highlights,
      caption: text("caption") || `${hook} ${payoff}`,
      firstComment: text("firstComment"),
      hashtags,
      mode: asMode(record.mode),
    };
  });
}

export async function maybeAiHooks(brand: BrandConfig, lang: string, count: number): Promise<HookCard[] | null> {
  const endpoint = resolveAiEndpoint();
  if (!endpoint) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(endpoint.url, {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${endpoint.key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: endpoint.model,
        temperature: 0.9,
        messages: [
          {
            role: "system",
            content:
              "You write short vertical-video scripts. Return only a JSON array. No disease cures, no doses, no instructions to stop medication. Each object needs hook, tension, payoff, typed, highlights (string array), caption, firstComment, hashtags (string array), and mode (confession or wish).",
          },
          {
            role: "user",
            content: `Brand ${brand.name} (${brand.domain}), template ${brand.template}, language ${lang}. Write ${count} distinct hooks. typed must be under 110 characters. End-card context: ${brand.endCard}`,
          },
        ],
      }),
    });
    if (!response.ok) {
      console.warn(`AI hooks HTTP ${response.status}. Using the offline bank.`);
      return null;
    }
    const payload = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const content = payload.choices?.[0]?.message?.content ?? "";
    const cards = parseCards(extractJsonArray(content));
    if (cards.length === 0) return null;
    console.log(`AI hooks from ${endpoint.provider} (${endpoint.model}): ${cards.length}`);
    return cards;
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    console.warn(`AI hooks unavailable (${message}). Using the offline bank.`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}
