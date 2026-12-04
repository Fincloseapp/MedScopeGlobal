/** Client TTS — locale-matched Web Speech, Edge neural when the PC lacks that accent. */

import {
  SLIDE_PAUSE_MS,
  naturalizeAndSplit,
  naturalizeCzechForSpeech,
} from "@/lib/tts/naturalize-czech";
import {
  pickVoice,
  resolveSpeechLang,
  speechLangPrimary,
  voiceMatchesContentLocale,
  type VoiceGender,
} from "@/lib/tts/voice-picker";
import { getEffectiveVoiceGender } from "@/lib/tts/voice-session";

export type { VoiceGender };

const VOICE_PREF_KEY = "medscope-tts-voice-gender";

let activeUtterance: SpeechSynthesisUtterance | null = null;
let activeAudio: HTMLAudioElement | null = null;
let speakGeneration = 0;

export function getVoiceGenderPreference(): VoiceGender {
  if (typeof window === "undefined") return "auto";
  try {
    const v = localStorage.getItem(VOICE_PREF_KEY);
    if (v === "male" || v === "female" || v === "auto") return v;
  } catch {
    /* ignore */
  }
  return "auto";
}

export function setVoiceGenderPreference(gender: VoiceGender): void {
  try {
    if (gender === "auto") localStorage.removeItem(VOICE_PREF_KEY);
    else localStorage.setItem(VOICE_PREF_KEY, gender);
  } catch {
    /* ignore */
  }
}

export function stopSpeaking(): void {
  speakGeneration += 1;
  if (typeof window !== "undefined" && window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
  activeUtterance = null;
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.removeAttribute("src");
      activeAudio.load();
    } catch {
      /* ignore */
    }
    activeAudio = null;
  }
}

function loadVoices(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !window.speechSynthesis) return [];
  return window.speechSynthesis.getVoices();
}

export function waitForVoices(timeoutMs = 2500): Promise<SpeechSynthesisVoice[]> {
  return new Promise((resolve) => {
    const existing = loadVoices();
    if (existing.length) {
      resolve(existing);
      return;
    }
    const deadline = Date.now() + timeoutMs;
    const tick = () => {
      const voices = loadVoices();
      if (voices.length || Date.now() >= deadline) {
        window.speechSynthesis?.removeEventListener("voiceschanged", tick);
        resolve(voices);
      }
    };
    window.speechSynthesis?.addEventListener("voiceschanged", tick);
    try {
      window.speechSynthesis?.getVoices();
    } catch {
      /* ignore */
    }
    tick();
  });
}

export type SpeakOptions = {
  lang?: string;
  gender?: VoiceGender;
  rate?: number;
  pitch?: number;
  /** Use Edge neural when no locale-matched Web Speech voice exists. */
  preferNeural?: boolean;
};

const CZECH_SPEECH_RATE = 0.92;
const CZECH_SPEECH_PITCH = 1.02;
const EN_SPEECH_RATE = 1.0;
const OTHER_SPEECH_RATE = 0.95;
const SENTENCE_PAUSE_MS = 280;
const QUESTION_PAUSE_MS = 380;
const PARAGRAPH_PAUSE_MS = 620;
const EDGE_CHUNK_CHARS = 360;

function resolveSpeechDefaults(lang: string, opts: SpeakOptions) {
  const resolvedLang = resolveSpeechLang(opts.lang ?? lang);
  const lower = resolvedLang.toLowerCase();
  const isEn = lower.startsWith("en");
  const isCs = lower.startsWith("cs");
  return {
    lang: resolvedLang,
    rate: opts.rate ?? (isEn ? EN_SPEECH_RATE : isCs ? CZECH_SPEECH_RATE : OTHER_SPEECH_RATE),
    pitch: opts.pitch ?? (isCs ? CZECH_SPEECH_PITCH : 1.0),
    gender: opts.gender,
    preferNeural: opts.preferNeural ?? !isEn,
  };
}

function pauseAfterUtterance(text: string): number {
  const t = text.trim();
  if (/[?!…]$/.test(t)) return QUESTION_PAUSE_MS;
  if (/[,;:]$/.test(t)) return Math.round(SENTENCE_PAUSE_MS * 0.7);
  return SENTENCE_PAUSE_MS;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function prepareParts(text: string, lang: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const lower = lang.toLowerCase();
  if (lower.startsWith("cs") || lower.startsWith("sk")) {
    return naturalizeAndSplit(trimmed);
  }
  return trimmed
    .split(/(?<=[.!?…])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 2);
}

function resolveGender(opts: SpeakOptions): "male" | "female" {
  const g = opts.gender ?? getEffectiveVoiceGender();
  if (g === "male" || g === "female") return g;
  return "female";
}

function hasLocaleWebVoice(lang: string, voices = loadVoices()): boolean {
  const voice = pickVoice("auto", lang, voices);
  return Boolean(voice && voiceMatchesContentLocale(voice, lang));
}

function chunkForNeural(text: string, lang: string): string[] {
  const primary = speechLangPrimary(lang);
  const prepared =
    primary === "cs" || primary === "sk"
      ? naturalizeCzechForSpeech(text).trim()
      : text.trim();
  if (!prepared) return [];

  const sentences = prepared
    .split(/(?<=[.!?…])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 2);
  if (!sentences.length) return [prepared];

  const parts: string[] = [];
  let buf = "";
  for (const sentence of sentences) {
    const next = buf ? `${buf} ${sentence}` : sentence;
    if (next.length > EDGE_CHUNK_CHARS && buf) {
      parts.push(buf);
      buf = sentence;
    } else {
      buf = next;
    }
  }
  if (buf) parts.push(buf);
  return parts.filter((p) => p.length > 2);
}

async function fetchNeuralAudio(
  text: string,
  lang: string,
  gender: "male" | "female"
): Promise<ArrayBuffer | null> {
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer =
    controller != null
      ? setTimeout(() => {
          try {
            controller.abort();
          } catch {
            /* ignore */
          }
        }, 28_000)
      : null;
  try {
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({ text, lang, gender }),
      signal: controller?.signal,
    });
    if (!res.ok) return null;
    const ct = res.headers.get("content-type") ?? "";
    if (!ct.includes("audio")) return null;
    return await res.arrayBuffer();
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function playAudioBuffer(buf: ArrayBuffer, gen: number): Promise<void> {
  return new Promise((resolve, reject) => {
    if (gen !== speakGeneration) {
      resolve();
      return;
    }
    const blob = new Blob([buf], { type: "audio/mpeg" });
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    activeAudio = audio;
    audio.onended = () => {
      URL.revokeObjectURL(url);
      if (activeAudio === audio) activeAudio = null;
      resolve();
    };
    audio.onerror = () => {
      URL.revokeObjectURL(url);
      if (activeAudio === audio) activeAudio = null;
      reject(new Error("Neural audio playback failed"));
    };
    void audio.play().catch((err) => {
      URL.revokeObjectURL(url);
      if (activeAudio === audio) activeAudio = null;
      reject(err);
    });
  });
}

async function speakViaNeural(
  text: string,
  opts: SpeakOptions,
  gen: number
): Promise<boolean> {
  const gender = resolveGender(opts);
  const lang = resolveSpeechLang(opts.lang ?? "cs-CZ");
  const chunks = chunkForNeural(text, lang);
  if (!chunks.length) return false;

  let playedAny = false;
  for (let i = 0; i < chunks.length; i++) {
    if (gen !== speakGeneration) break;
    const part = chunks[i]!;
    const buf = await fetchNeuralAudio(part, lang, gender);
    if (!buf) {
      if (!playedAny) return false;
      break;
    }
    await playAudioBuffer(buf, gen);
    playedAny = true;
    if (i < chunks.length - 1) await sleep(pauseAfterUtterance(part));
  }
  return playedAny;
}

function speakOnce(text: string, opts: SpeakOptions, gen: number): Promise<void> {
  const trimmed = text.trim();
  if (!trimmed) return Promise.resolve();

  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !window.speechSynthesis) {
      reject(new Error("Web Speech API unavailable"));
      return;
    }

    const defaults = resolveSpeechDefaults(opts.lang ?? "cs-CZ", opts);
    const primary = speechLangPrimary(defaults.lang);
    const utterance = new SpeechSynthesisUtterance(trimmed);
    utterance.lang = defaults.lang;
    utterance.rate = opts.rate ?? defaults.rate;
    utterance.pitch = opts.pitch ?? defaults.pitch;
    const voices = loadVoices();
    const voice = pickVoice(defaults.gender ?? "auto", defaults.lang, voices);

    if (voice && voiceMatchesContentLocale(voice, defaults.lang)) {
      utterance.voice = voice;
      if (voice.lang) utterance.lang = voice.lang.replace("_", "-");
    } else if (primary === "cs" || primary === "en" || primary === "sk" || primary === "de") {
      reject(new Error(`${primary} voice unavailable`));
      return;
    }

    utterance.onend = () => {
      if (gen !== speakGeneration) return;
      if (activeUtterance === utterance) activeUtterance = null;
      resolve();
    };
    utterance.onerror = () => {
      if (gen !== speakGeneration) return;
      if (activeUtterance === utterance) activeUtterance = null;
      reject(new Error("Web Speech synthesis failed"));
    };

    activeUtterance = utterance;
    window.speechSynthesis.speak(utterance);
  });
}

async function speakNaturalChunks(parts: string[], opts: SpeakOptions, gen: number): Promise<void> {
  let firstError: Error | null = null;
  for (let i = 0; i < parts.length; i++) {
    if (gen !== speakGeneration) break;
    const part = parts[i]!;
    const rate = (opts.rate ?? 1) * (0.985 + (i % 4) * 0.008);
    const pitch = (opts.pitch ?? 1) * (0.995 + (i % 3) * 0.006);
    try {
      await speakOnce(part, { ...opts, rate, pitch }, gen);
      if (i < parts.length - 1) await sleep(pauseAfterUtterance(part));
    } catch (err) {
      firstError = err instanceof Error ? err : new Error(String(err));
      break;
    }
  }
  if (firstError) throw firstError;
}

async function speakWithLocaleStrategy(
  text: string,
  defaults: ReturnType<typeof resolveSpeechDefaults>,
  gen: number
): Promise<void> {
  const voices = loadVoices();
  const localOk = hasLocaleWebVoice(defaults.lang, voices);

  if (localOk) {
    const paragraphs = text
      .replace(/\r/g, "")
      .split(/\n\n+/)
      .map((p) => p.trim())
      .filter((p) => p.length > 2);
    const blocks = paragraphs.length ? paragraphs : [text.trim()];
    for (let bi = 0; bi < blocks.length; bi++) {
      if (gen !== speakGeneration) break;
      const parts = prepareParts(blocks[bi]!, defaults.lang);
      await speakNaturalChunks(parts, defaults, gen);
      if (bi < blocks.length - 1) {
        await sleep(
          speechLangPrimary(defaults.lang) === "cs" ? PARAGRAPH_PAUSE_MS : SLIDE_PAUSE_MS
        );
      }
    }
    return;
  }

  if (defaults.preferNeural) {
    const ok = await speakViaNeural(text, defaults, gen);
    if (ok) return;
  }

  throw new Error(
    `${speechLangPrimary(defaults.lang)} voice unavailable — install a system voice or retry neural TTS`
  );
}

export async function speak(text: string, lang = "cs-CZ", gender?: VoiceGender): Promise<void> {
  await waitForVoices();
  stopSpeaking();
  const gen = speakGeneration;
  const defaults = resolveSpeechDefaults(lang, { lang, gender });
  return speakWithLocaleStrategy(text, defaults, gen);
}

export async function speakFullText(text: string, opts: SpeakOptions = {}): Promise<void> {
  await waitForVoices();
  stopSpeaking();
  const gen = speakGeneration;
  const defaults = resolveSpeechDefaults(opts.lang ?? "cs-CZ", opts);
  return speakWithLocaleStrategy(text, defaults, gen);
}

export async function speakSlideText(
  title: string,
  body: string,
  opts: SpeakOptions = {},
  slideIndex = 0
): Promise<void> {
  await waitForVoices();
  stopSpeaking();
  const gen = speakGeneration;
  const defaults = resolveSpeechDefaults(opts.lang ?? "cs-CZ", opts);
  const combined = `${title}. ${body}`;
  const rate = defaults.rate * (0.95 + (slideIndex % 5) * 0.025);
  const pitch = defaults.pitch * (0.98 + (slideIndex % 3) * 0.02);
  return speakWithLocaleStrategy(combined, { ...defaults, rate, pitch }, gen);
}
