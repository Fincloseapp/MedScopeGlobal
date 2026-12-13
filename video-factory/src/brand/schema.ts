import type { BrandConfig, HookCard, RitualMode } from "../types";

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${label} must be a JSON object`);
  }
  return value as Record<string, unknown>;
}

function requiredString(source: Record<string, unknown>, key: string, label: string): string {
  const value = source[key];
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${label} is missing a non-empty "${key}"`);
  }
  return value.trim();
}

function parseColors(value: unknown, label: string): Record<string, string> {
  const record = asRecord(value, `${label}.colors`);
  const colors: Record<string, string> = {};
  for (const [key, entry] of Object.entries(record)) {
    if (typeof entry === "string" && entry.trim()) colors[key] = entry.trim();
  }
  if (!colors.bg) throw new Error(`${label}.colors.bg is required`);
  return colors;
}

function parseFonts(value: unknown, label: string): BrandConfig["fonts"] {
  const record = asRecord(value, `${label}.fonts`);
  return {
    display: requiredString(record, "display", `${label}.fonts`),
    body: requiredString(record, "body", `${label}.fonts`),
    mono: requiredString(record, "mono", `${label}.fonts`),
  };
}

function parseMode(value: unknown): RitualMode | undefined {
  if (value === "confession" || value === "wish") return value;
  return undefined;
}

function parseHook(value: unknown, label: string): HookCard {
  const record = asRecord(value, label);
  const highlights = Array.isArray(record.highlights)
    ? record.highlights.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    : [];
  const hashtags = Array.isArray(record.hashtags)
    ? record.hashtags.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    : [];
  return {
    hook: requiredString(record, "hook", label),
    tension: requiredString(record, "tension", label),
    payoff: requiredString(record, "payoff", label),
    typed: requiredString(record, "typed", label),
    highlights,
    caption: typeof record.caption === "string" ? record.caption : requiredString(record, "hook", label),
    firstComment: typeof record.firstComment === "string" ? record.firstComment : "",
    hashtags,
    mode: parseMode(record.mode),
    lang: typeof record.lang === "string" ? record.lang : undefined,
    visual: typeof record.visual === "string" && record.visual.trim() ? record.visual.trim() : undefined,
  };
}

export function parseBrand(input: unknown, label = "brand"): BrandConfig {
  const record = asRecord(input, label);
  const id = requiredString(record, "id", label);
  if (!/^[a-z0-9-]+$/.test(id)) {
    throw new Error(`${label} id "${id}" must be a lowercase slug`);
  }
  const domain = requiredString(record, "domain", label);
  const name = typeof record.name === "string" && record.name.trim() ? record.name.trim() : id;
  const hooks = Array.isArray(record.hooks) ? record.hooks.map((hook, index) => parseHook(hook, `${label}.hooks[${index}]`)) : [];
  const visuals = Array.isArray(record.visuals)
    ? record.visuals.filter((item): item is string => typeof item === "string" && item.trim().length > 0).map((item) => item.trim())
    : [];
  return {
    id,
    name,
    domain,
    url: typeof record.url === "string" && record.url.trim() ? record.url.trim() : `https://${domain}`,
    template: requiredString(record, "template", label),
    colors: parseColors(record.colors, label),
    fonts: parseFonts(record.fonts, label),
    endCard: requiredString(record, "endCard", label),
    watermark: typeof record.watermark === "string" && record.watermark.trim() ? record.watermark.trim() : domain,
    hooks,
    visuals: visuals.length > 0 ? visuals : undefined,
  };
}
