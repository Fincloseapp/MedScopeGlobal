/** Web Speech voice selection — locale of the opened page, gender override. */

import { getEffectiveVoiceGender } from "@/lib/tts/voice-session";

export type VoiceGender = "male" | "female" | "auto";

/** Known Czech voice name fragments (Windows Jakub/Vlasta/Antonin, Google čeština, Ivona, macOS Zuzana). */
const CZECH_VOICE_HINTS =
  /jakub|anton[ií]n|vlasta|ivona|zuzana|barbora|libor|josef|marie|petra|elena|jana|pavel|martin|čeština|cestina|czech|cs[_-]?cz|google.*cs|microsoft.*cs|microsoft.*jakub|microsoft.*anton|neural.*cs|cs-cz-/i;

/** Prefer true Czech neural / system voices over generic TTS. */
const NATIVE_CZECH_NEURAL =
  /vlasta|anton[ií]n|jakub|microsoft.*(czech|čeština|cestina|cs)|google.*(czech|čeština|cestina|cs)|zuzana.*cs|cs-cz-.*neural/i;

const NATIVE_ENGLISH =
  /neural|natural|google.*(us|uk|en)|microsoft.*(aria|guy|jenny|ryan|sonia|zira|david|mark)|samantha|alex|victoria|daniel/i;

const SK_VOICE_HINTS = /sloven|slovak|sk[_-]?sk|laura|lúcia|lucia|filip/i;
const DE_VOICE_HINTS = /german|deutsch|de[_-]?de|hedda|katja|stefan|google.*de|microsoft.*de/i;

export function resolveSpeechLang(lang?: string | null): string {
  if (!lang) return "cs-CZ";
  const l = lang.toLowerCase().replace("_", "-");
  if (l.startsWith("en-gb") || l === "en-uk") return "en-GB";
  if (l.startsWith("en")) return "en-US";
  if (l.startsWith("cs")) return "cs-CZ";
  if (l.startsWith("sk")) return "sk-SK";
  if (l.startsWith("de")) return "de-DE";
  if (l.startsWith("fr")) return "fr-FR";
  if (l.startsWith("es")) return "es-ES";
  if (l.startsWith("it")) return "it-IT";
  if (l.startsWith("pl")) return "pl-PL";
  if (l.includes("-")) return lang;
  return `${l}-${l.toUpperCase()}`;
}

/** Primary language code of the page/content being read (cs, en, sk, …). */
export function speechLangPrimary(lang?: string | null): string {
  return resolveSpeechLang(lang).toLowerCase().slice(0, 2);
}

function loadVoices(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !window.speechSynthesis) return [];
  return window.speechSynthesis.getVoices();
}

export function isCzechVoice(v: SpeechSynthesisVoice): boolean {
  const lang = v.lang.toLowerCase().replace("_", "-");
  if (lang === "cs-cz" || lang.startsWith("cs-") || lang === "cs") return true;
  if (CZECH_VOICE_HINTS.test(v.name)) return true;
  return false;
}

export function isEnglishVoice(v: SpeechSynthesisVoice): boolean {
  if (isCzechVoice(v)) return false;
  const lang = v.lang.toLowerCase().replace("_", "-");
  return lang.startsWith("en");
}

function isEnglishOnlyVoice(v: SpeechSynthesisVoice): boolean {
  return isEnglishVoice(v);
}

function voiceLangCode(v: SpeechSynthesisVoice): string {
  return v.lang.toLowerCase().replace("_", "-");
}

/** True when the system voice accent matches the content locale. */
export function voiceMatchesContentLocale(
  voice: SpeechSynthesisVoice,
  lang: string
): boolean {
  const want = resolveSpeechLang(lang).toLowerCase();
  const primary = want.slice(0, 2);
  if (primary === "cs") return isCzechVoice(voice);
  if (primary === "en") return isEnglishVoice(voice);
  if (primary === "sk") {
    const code = voiceLangCode(voice);
    return code.startsWith("sk") || SK_VOICE_HINTS.test(voice.name);
  }
  if (primary === "de") {
    const code = voiceLangCode(voice);
    return code.startsWith("de") || DE_VOICE_HINTS.test(voice.name);
  }
  return voiceLangCode(voice).startsWith(primary);
}

/**
 * Filter voices for the opened content locale.
 * Never returns a cross-accent pool (no English for Czech pages, no Czech for English).
 */
export function filterVoicesForLang(
  voices: SpeechSynthesisVoice[],
  lang: string
): SpeechSynthesisVoice[] {
  const resolved = resolveSpeechLang(lang);
  const l = resolved.toLowerCase();

  if (l.startsWith("en")) {
    return voices.filter(isEnglishVoice);
  }
  if (l.startsWith("cs")) {
    const czech = voices.filter(isCzechVoice);
    if (czech.length) return czech;
    // Closest Slavic accent only — still never English.
    return voices.filter((v) => {
      const code = voiceLangCode(v);
      return code.startsWith("sk") && !isEnglishOnlyVoice(v);
    });
  }
  if (l.startsWith("sk")) {
    const sk = voices.filter(
      (v) => voiceLangCode(v).startsWith("sk") || SK_VOICE_HINTS.test(v.name)
    );
    if (sk.length) return sk;
    return voices.filter(isCzechVoice);
  }
  if (l.startsWith("de")) {
    return voices.filter(
      (v) => voiceLangCode(v).startsWith("de") || DE_VOICE_HINTS.test(v.name)
    );
  }

  const prefix = l.slice(0, 2);
  // Strict match only — empty means “no accent-correct voice”, never a random default.
  return voices.filter((v) => voiceLangCode(v).startsWith(prefix));
}

function scoreVoice(v: SpeechSynthesisVoice, gender: VoiceGender, lang: string): number {
  const name = v.name.toLowerCase();
  const vlang = voiceLangCode(v);
  const want = resolveSpeechLang(lang).toLowerCase();
  const wantEn = want.startsWith("en");
  const wantCs = want.startsWith("cs");
  const wantSk = want.startsWith("sk");
  const wantDe = want.startsWith("de");
  const prefix = want.slice(0, 2);
  let score = 0;

  if (!voiceMatchesContentLocale(v, lang)) return -1000;

  if (wantEn) {
    if (want.startsWith("en-gb") && vlang.startsWith("en-gb")) score += 70;
    else if (vlang.startsWith("en-us")) score += 55;
    else if (vlang.startsWith("en")) score += 45;
    if (NATIVE_ENGLISH.test(name)) score += 35;
    if (isCzechVoice(v)) return -1000;
  } else if (wantCs) {
    if (vlang === "cs-cz") score += 80;
    else if (vlang.startsWith("cs")) score += 65;
    else if (vlang.startsWith("sk")) score += 15;
    if (NATIVE_CZECH_NEURAL.test(v.name) || NATIVE_CZECH_NEURAL.test(vlang)) score += 90;
    if (CZECH_VOICE_HINTS.test(v.name)) score += 50;
    if (isEnglishOnlyVoice(v)) return -1000;
  } else if (wantSk) {
    if (vlang.startsWith("sk")) score += 80;
    else if (isCzechVoice(v)) score += 25;
  } else if (wantDe) {
    if (vlang.startsWith("de-de")) score += 80;
    else if (vlang.startsWith("de")) score += 65;
  } else {
    if (vlang.startsWith(prefix)) score += 80;
  }

  if (gender === "female") {
    if (
      /vlasta|zuzana|ivona|barbora|petra|elena|marie|jana|aria|jenny|sonia|zira|samantha|victoria|katja|hedda|female|woman|girl/i.test(
        name
      )
    )
      score += 40;
  }
  if (gender === "male") {
    if (
      /jakub|anton[ií]n|libor|josef|pavel|martin|guy|ryan|david|mark|daniel|stefan|filip|male|man|boy/i.test(
        name
      )
    )
      score += 40;
  }

  if (v.localService) score += 8;
  return score;
}

export function pickVoice(
  gender: VoiceGender,
  lang = "cs",
  voices = loadVoices()
): SpeechSynthesisVoice | null {
  const candidates = filterVoicesForLang(voices, lang);
  if (!candidates.length) return null;

  const effective = gender === "auto" ? getEffectiveVoiceGender() : gender;
  const resolved = effective === "auto" ? "female" : effective;
  const ranked = [...candidates].sort(
    (a, b) => scoreVoice(b, resolved, lang) - scoreVoice(a, resolved, lang)
  );
  const best = ranked[0] ?? null;
  if (!best || scoreVoice(best, resolved, lang) < 0) return null;
  return best;
}

/** Locale-matched voices for UI — accent follows the opened page language. */
export function listVoicesForLang(lang = "cs-CZ"): SpeechSynthesisVoice[] {
  const voices = loadVoices();
  const filtered = filterVoicesForLang(voices, lang);
  const effective = getEffectiveVoiceGender();
  const resolved = effective === "auto" ? "female" : effective;
  return [...filtered].sort(
    (a, b) => scoreVoice(b, resolved, lang) - scoreVoice(a, resolved, lang)
  );
}

export function describeSelectedVoice(lang = "cs-CZ"): string | null {
  const voice = pickVoice("auto", lang);
  if (!voice) return null;
  return voice.name;
}
