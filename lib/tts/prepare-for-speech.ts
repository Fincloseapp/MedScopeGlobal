/**
 * Listening text for Web Speech API.
 * Strips markup, expands abbreviations, breaks long sentences,
 * and wraps articles in a locale-matched broadcast open
 * (Czech accent/copy on /cs, English on /en, etc.).
 */

import { naturalizeCzechForSpeech } from "@/lib/tts/naturalize-czech";
import { resolveSpeechLang, speechLangPrimary } from "@/lib/tts/voice-picker";

const CZECH_ABBR_SPOKEN: Record<string, string> = {
  MUDr: "mudr",
  MDDr: "mddr",
  PhDr: "phdr",
  RNDr: "rndr",
  MVDr: "mvdr",
  Bc: "bakalář",
  Mgr: "magistr",
  PhD: "doktor filozofie",
  LF: "lékařská fakulta",
  NZIS: "národní zdravotnický informační systém",
  MZČR: "ministerstvo zdravotnictví",
  MZCR: "ministerstvo zdravotnictví",
  ÚZIS: "ústav zdravotnických informací a statistik",
  SÚKL: "státní ústav pro kontrolu léčiv",
  WHO: "světová zdravotnická organizace",
  EMA: "evropská agentura pro léčivé přípravky",
  FDA: "americký úřad pro potraviny a léčiva",
  RCT: "randomizovaná kontrolovaná studie",
  NNT: "počet pacientů k vyléčení jednoho",
  NNH: "počet pacientů k poškození jednoho",
  BMI: "index tělesné hmotnosti",
  PCR: "polymerázová řetězová reakce",
  MRI: "magnetická rezonance",
  CT: "počítačová tomografie",
  EKG: "elektrokardiogram",
  ECG: "elektrokardiogram",
  ICU: "jednotka intenzivní péče",
  JIP: "jednotka intenzivní péče",
  ARO: "anesteziologicko-resuscitační oddělení",
  PZS: "poskytovatel zdravotních služeb",
  VZP: "Všeobecná zdravotní pojišťovna",
};

const MAX_SPEECH_SENTENCE = 110;

/** Spoken brands — spaced so TTS pronounces them clearly. */
export const SPOKEN_BRAND_CS = "Med Scope Global";
export const SPOKEN_BRAND_VLV = "Via Longe Vita";

export type SpeechBrand = "medscope" | "vialongevita";

function detectSpeechBrand(): SpeechBrand {
  if (typeof window === "undefined") return "vialongevita";
  try {
    const host = window.location.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "vialongevita.com" || host.includes("vialongevita")) return "vialongevita";
    const path = window.location.pathname;
    const search = window.location.search;
    if (/\/vialongevita(\/|$)/i.test(path)) return "vialongevita";
    if (/\/article(\/|$)/i.test(path)) return "vialongevita";
    if (/[?&](z=vlv|cteni=1)/i.test(search)) return "vialongevita";
  } catch {
    /* ignore */
  }
  return "vialongevita";
}

function spokenBrand(brand: SpeechBrand): string {
  return brand === "vialongevita" ? SPOKEN_BRAND_VLV : SPOKEN_BRAND_CS;
}

type BroadcastCopy = {
  open: (brand: string) => string;
  presentTitle: (title: string) => string;
  presentUntitled: string;
  closing: string;
};

const BROADCAST: Record<string, BroadcastCopy> = {
  cs: {
    open: (brand) =>
      brand === SPOKEN_BRAND_VLV
        ? `Dobrý den. Vítá vás ${brand}, magazín o dlouhověkosti.`
        : `Dobrý den. Vítá vás ${brand}, zdravotní agenda.`,
    presentTitle: (title) => `Dnes si vám dovolíme představit článek: ${title}.`,
    presentUntitled: "Dnes si vám dovolíme představit následující článek.",
    closing:
      "Děkujeme za pozornost. Informace slouží ke vzdělávání a nenahrazují radu lékaře.",
  },
  sk: {
    open: (brand) =>
      brand === SPOKEN_BRAND_VLV
        ? `Dobrý deň. Víta vás ${brand}, magazín o dlhovekosti.`
        : `Dobrý deň. Víta vás ${brand}, zdravotná agenda.`,
    presentTitle: (title) => `Dnes vám predstavíme článok: ${title}.`,
    presentUntitled: "Dnes vám predstavíme nasledujúci článok.",
    closing:
      "Ďakujeme za pozornosť. Informácie slúžia na vzdelávanie a nenahrádzajú radu lekára.",
  },
  de: {
    open: (brand) =>
      brand === SPOKEN_BRAND_VLV
        ? `Guten Tag. Willkommen bei ${brand}, dem Magazin für Langlebigkeit.`
        : `Guten Tag. Willkommen bei ${brand}, der Gesundheitsagenda.`,
    presentTitle: (title) => `Heute stellen wir Ihnen den Artikel vor: ${title}.`,
    presentUntitled: "Heute stellen wir Ihnen den folgenden Artikel vor.",
    closing:
      "Vielen Dank für Ihre Aufmerksamkeit. Die Informationen dienen der Bildung und ersetzen keinen ärztlichen Rat.",
  },
  en: {
    open: (brand) =>
      brand === SPOKEN_BRAND_VLV
        ? `Hello. Welcome to ${brand}, the longevity magazine.`
        : `Hello. Welcome to ${brand}, the health desk.`,
    presentTitle: (title) => `Today we present the article: ${title}.`,
    presentUntitled: "Today we present the following article.",
    closing:
      "Thank you for listening. This information is for education and does not replace medical advice.",
  },
};

function broadcastCopy(locale?: string | null): BroadcastCopy {
  const primary = speechLangPrimary(locale);
  return BROADCAST[primary] ?? BROADCAST.en!;
}

export function stripHtmlForSpeech(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<\/h[1-6]>/gi, ". ")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, " a ")
    .replace(/&lt;/gi, "")
    .replace(/&gt;/gi, "")
    .replace(/&#\d+;/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function expandCzechAbbreviations(text: string): string {
  let t = text;
  const sorted = Object.entries(CZECH_ABBR_SPOKEN).sort((a, b) => b[0].length - a[0].length);
  for (const [abbr, spoken] of sorted) {
    const re = new RegExp(`\\b${abbr.replace(/\./g, "\\.?")}\\b`, "gi");
    t = t.replace(re, spoken);
  }
  return t;
}

/** Break long sentences for natural TTS pacing. */
export function breakLongSentencesForSpeech(text: string, maxLen = MAX_SPEECH_SENTENCE): string {
  const sentences = text.split(/(?<=[.!?])\s+/);
  const out: string[] = [];

  for (const sentence of sentences) {
    const s = sentence.trim();
    if (!s) continue;
    if (s.length <= maxLen) {
      out.push(s);
      continue;
    }
    const parts = s.split(/(?<=[,;:])\s+/);
    if (parts.length <= 1) {
      out.push(s);
      continue;
    }
    let chunk = "";
    for (const part of parts) {
      const candidate = chunk ? `${chunk} ${part}` : part;
      if (candidate.length > maxLen && chunk) {
        out.push(chunk.endsWith(".") ? chunk : `${chunk}.`);
        chunk = part;
      } else {
        chunk = candidate;
      }
    }
    if (chunk) {
      out.push(
        chunk.endsWith(".") || chunk.endsWith("!") || chunk.endsWith("?") ? chunk : `${chunk}.`
      );
    }
  }

  return out.join(" ");
}

/**
 * Full listening-text pipeline. Preserves paragraph breaks.
 * Czech/Slovak get abbreviation expansion + naturalization; other locales stay clean prose.
 */
export function toListeningText(raw: string, locale?: string | null): string {
  if (!raw?.trim()) return "";
  const primary = speechLangPrimary(locale);
  const czechLike = primary === "cs" || primary === "sk";

  const paragraphs = stripHtmlForSpeech(raw)
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const processed = paragraphs.map((para) => {
    if (!czechLike) {
      return breakLongSentencesForSpeech(para);
    }
    const expanded = expandCzechAbbreviations(para);
    const paced = breakLongSentencesForSpeech(expanded);
    return naturalizeCzechForSpeech(paced);
  });

  return processed.filter(Boolean).join("\n\n");
}

function normalizeCompare(s: string): string {
  return stripHtmlForSpeech(s)
    .toLowerCase()
    .replace(/[„“"'\u2013\u2014\-–—:.,!?]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripLeadingTitle(body: string, title: string): string {
  if (!title || !body) return body;
  const titleNorm = normalizeCompare(title);
  if (!titleNorm) return body;

  const plain = stripHtmlForSpeech(body);
  const plainNorm = normalizeCompare(plain);
  if (plainNorm.startsWith(titleNorm)) {
    // Drop the original title prefix (same length in normalized space ≈ original head)
    const re = new RegExp(
      `^\\s*${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*[.:–—-]*\\s*`,
      "i"
    );
    return plain.replace(re, "").trim();
  }
  return plain;
}

function buildArticleBody(input: {
  title?: string | null;
  excerpt?: string | null;
  content?: string | null;
}): string {
  const title = (input.title ?? "").trim();
  const excerptPlain = input.excerpt ? stripHtmlForSpeech(input.excerpt) : "";
  let contentPlain = input.content ? stripHtmlForSpeech(input.content) : "";
  contentPlain = stripLeadingTitle(contentPlain, title);

  const parts: string[] = [];

  if (excerptPlain) {
    const excerptNorm = normalizeCompare(excerptPlain);
    const contentNorm = normalizeCompare(contentPlain);
    const excerptHead = excerptNorm.slice(0, Math.min(90, excerptNorm.length));
    const alreadyInContent =
      excerptHead.length > 20 && contentNorm.startsWith(excerptHead);
    if (!alreadyInContent) {
      parts.push(excerptPlain);
    }
  }

  if (contentPlain) parts.push(contentPlain);
  return parts.join("\n\n").trim();
}

export type PrepareArticleSpeechOptions = {
  /**
   * Broadcast open: greeting + brand + title presentation.
   * Default true. Disable for video scripts / academy slides that already have their own open.
   */
  withBroadcastIntro?: boolean;
  /** Soft educational closing. Default follows withBroadcastIntro. */
  withClosing?: boolean;
  /**
   * Content / page locale (cs, en, sk, de, …).
   * Intro copy AND speech prep follow this — never force Czech on English pages.
   */
  locale?: string | null;
  /** Brand lockup for the open. Auto-detects ViaLongeVita host/path when omitted. */
  brand?: SpeechBrand;
};

/**
 * Prepare article text for pleasant locale-matched read-aloud.
 * Default: station ID → title → body → short closing (language of `locale`).
 */
export function prepareArticleForSpeech(
  input: {
    title?: string | null;
    excerpt?: string | null;
    content?: string | null;
  },
  options: PrepareArticleSpeechOptions = {}
): string {
  const withBroadcastIntro = options.withBroadcastIntro !== false;
  const withClosing = options.withClosing ?? withBroadcastIntro;
  const locale = resolveSpeechLang(options.locale ?? "cs");
  const brand = options.brand ?? detectSpeechBrand();
  const copy = broadcastCopy(locale);
  const brandSpoken = spokenBrand(brand);

  const title = (input.title ?? "").trim();
  const body = buildArticleBody(input);

  if (!title && !body) return "";

  if (!withBroadcastIntro) {
    const parts = [title, body].filter((p) => p.length > 2);
    return toListeningText(parts.join("\n\n"), locale);
  }

  const sections: string[] = [copy.open(brandSpoken)];

  if (title) {
    sections.push(copy.presentTitle(title));
  } else {
    sections.push(copy.presentUntitled);
  }

  if (body) {
    sections.push(body);
  }

  if (withClosing) {
    sections.push(copy.closing);
  }

  return toListeningText(sections.join("\n\n"), locale);
}
