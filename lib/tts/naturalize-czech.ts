/** Naturalize Czech medical/educational text for Web Speech API (spisovná čeština). */

const MEDICAL_ABBR: Record<string, string> = {
  EKG: "E K G",
  ECG: "E C G",
  TK: "tlak krve",
  RR: "dechová frekvence",
  SpO2: "saturace kyslíku",
  CO2: "oxid uhličitý",
  O2: "kyslík",
  mg: "miligramů",
  kg: "kilogramů",
  ml: "mililitrů",
  "mg/kg": "miligramů na kilogram",
  mmHg: "milimetrů rtuťového sloupce",
  bpm: "úderů za minutu",
  TNM: "T N M",
  HIV: "H I V",
  AIDS: "A I D S",
  COPD: "C O P D",
  CHOPN: "chronická obstrukční plicní nemoc",
  DM: "diabetes mellitus",
  HTN: "hypertenze",
  IV: "intravenózně",
  IM: "intramuskulárně",
  PO: "perorálně",
  MUDr: "mudr",
  MDDr: "mddr",
  PhDr: "phdr",
  RNDr: "rndr",
  MVDr: "mvdr",
  LF: "lékařská fakulta",
  NZIS: "národní zdravotnický informační systém",
  "MZČR": "ministerstvo zdravotnictví",
  MZCR: "ministerstvo zdravotnictví",
  "ÚZIS": "ústav zdravotnických informací a statistiky",
  "SÚKL": "státní ústav pro kontrolu léčiv",
  WHO: "světová zdravotnická organizace",
  JIP: "jednotka intenzivní péče",
  PZS: "poskytovatel zdravotních služeb",
  ATP: "á té pé",
  DNA: "dé en á",
  RNA: "er en á",
  mRNA: "em er en á",
  pH: "pé há",
  CO: "cé ó",
  NaCl: "chlorid sodný",
  H2O: "voda",
  "H₂O": "voda",
  SI: "es í",
  XP: "ikspé",
  AI: "á í",
  CNS: "cé en es",
  PNS: "pé en es",
  BMI: "bé em í",
  CT: "cé té",
  MRI: "em er í",
  PCR: "pé cé er",
};

/** Feminine cardinal forms used before letter designations (2b → dvě bé). */
const CZECH_DIGIT_SPOKEN: Record<string, string> = {
  "0": "nula",
  "1": "jedna",
  "2": "dvě",
  "3": "tři",
  "4": "čtyři",
  "5": "pět",
  "6": "šest",
  "7": "sedm",
  "8": "osm",
  "9": "devět",
  "10": "deset",
  "11": "jedenáct",
  "12": "dvanáct",
};

/** Czech letter names for medical staging (a → á, b → bé). */
const CZECH_LETTER: Record<string, string> = {
  a: "á",
  b: "bé",
  c: "cé",
  d: "dé",
  e: "e",
  f: "ef",
  g: "gé",
  h: "há",
  i: "í",
  j: "jé",
  k: "ká",
  l: "el",
  m: "em",
  n: "en",
  o: "o",
  p: "pé",
  q: "kvé",
  r: "er",
  s: "es",
  t: "té",
  u: "u",
  v: "vé",
  w: "dvojité vé",
  x: "iks",
  y: "ypsilon",
  z: "zet",
};

const PAUSE = "\u0000";

function speakDigit(n: string): string {
  if (CZECH_DIGIT_SPOKEN[n]) return CZECH_DIGIT_SPOKEN[n]!;
  return n
    .split("")
    .map((d) => CZECH_DIGIT_SPOKEN[d] ?? d)
    .join(" ");
}

function speakLetter(ch: string): string {
  return CZECH_LETTER[ch.toLowerCase()] ?? ch;
}

/** e.g. 2b → dvě bé, 3a → tři á, T2N1 → té dva en jedna */
function expandLetterNumberPatterns(text: string): string {
  let t = text;

  // Digit(s) + letter: 2b, 10a, stage IIIb handled separately
  t = t.replace(/\b(\d{1,2})([a-d])\b/gi, (_, num, letter) => {
    return `${speakDigit(num)} ${speakLetter(letter)}`;
  });

  // Letter + digit: a1, T1 (single letter prefix staging)
  t = t.replace(/\b([A-Za-z])(\d+)\b/g, (_, letter, num) => {
    const spokenLetter = speakLetter(letter);
    const spokenNum = num
      .split("")
      .map((d: string) => CZECH_DIGIT_SPOKEN[d] ?? d)
      .join(" ");
    return `${spokenLetter} ${spokenNum}`;
  });

  // Roman numerals with letter suffix: IIIb / IVa (uppercase only — never "Via")
  t = t.replace(/\b([IVXLC]{1,6})([a-d])\b/g, (_, roman, letter) => {
    return `${roman} ${speakLetter(letter)}`;
  });

  return t;
}

export function naturalizeCzechForSpeech(raw: string): string {
  let t = raw.replace(/\r/g, "").replace(/[#*]/g, " ");

  // Parentheses — brief pause, skip inner if very short abbrev
  t = t.replace(/\(([^)]+)\)/g, (_, inner) => {
    const trimmed = inner.trim();
    if (trimmed.length <= 6 && /^[A-Z0-9/]+$/i.test(trimmed)) return ` ${PAUSE} `;
    return ` ${PAUSE} ${trimmed} ${PAUSE} `;
  });

  // Medical / academy abbreviations first (before letter+digit staging).
  // Short ALL-CAPS codes match case-sensitively so Czech words like "si" / "Via" survive.
  for (const [abbr, spoken] of Object.entries(MEDICAL_ABBR).sort((a, b) => b[0].length - a[0].length)) {
    const escaped = abbr.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const shortCode = abbr.length <= 3 && abbr === abbr.toUpperCase();
    const re = new RegExp(`\\b${escaped}\\b`, shortCode ? "g" : "gi");
    t = t.replace(re, spoken);
  }

  // Letter+number medical staging (2b, T1…)
  t = expandLetterNumberPatterns(t);

  // Slashes between words → pause (not "lomítko")
  t = t.replace(/\s+\/\s+/g, ` ${PAUSE} `);
  t = t.replace(/(\w)\/(\w)/g, `$1 ${PAUSE} $2`);

  // Dashes → pause
  t = t.replace(/\s*[–—-]\s*/g, ` ${PAUSE} `);

  // Blood pressure / ratios: 120/80 → sto dvacet pause osmdesát
  t = t.replace(/\b(\d+)\s*\/\s*(\d+)\b/g, (_, a, b) => {
    return `${speakDigit(a)} ${PAUSE} ${speakDigit(b)}`;
  });

  // Czech decimal numbers: 3,5 → tři celá pět
  t = t.replace(/\b(\d+),(\d+)\b/g, (_, whole, frac) => {
    return `${speakDigit(whole)} celá ${frac.split("").map((d: string) => CZECH_DIGIT_SPOKEN[d] ?? d).join(" ")}`;
  });

  // Collapse whitespace
  t = t.replace(/\s+/g, " ").trim();

  return t;
}

const MAX_UTTERANCE_CHARS = 160;

/** Split a pause-free chunk into sentence-sized utterances for human pacing. */
function splitSentences(chunk: string): string[] {
  const trimmed = chunk.trim();
  if (!trimmed) return [];

  const sentences = trimmed
    .split(/(?<=[.!?…])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 2);

  if (!sentences.length) return trimmed.length > 2 ? [trimmed] : [];

  const out: string[] = [];
  for (const sentence of sentences) {
    if (sentence.length <= MAX_UTTERANCE_CHARS) {
      out.push(sentence);
      continue;
    }
    // Long clause: break on commas / semicolons so Czech does not drone in one breath.
    const clauses = sentence
      .split(/(?<=[,;:])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (clauses.length <= 1) {
      out.push(sentence);
      continue;
    }
    let buf = "";
    for (const clause of clauses) {
      const next = buf ? `${buf} ${clause}` : clause;
      if (next.length > MAX_UTTERANCE_CHARS && buf) {
        out.push(buf);
        buf = clause;
      } else {
        buf = next;
      }
    }
    if (buf) out.push(buf);
  }
  return out;
}

/**
 * Split naturalized text into speakable utterances.
 * Pause markers AND sentence boundaries → short human-paced chunks
 * (fixes the “robot English-accent dump” of whole paragraphs).
 */
export function splitIntoUtterances(naturalized: string): string[] {
  const byPause = naturalized
    .split(PAUSE)
    .map((s) => s.trim())
    .filter((s) => s.length > 2);

  const out: string[] = [];
  for (const chunk of byPause) {
    out.push(...splitSentences(chunk));
  }
  return out;
}

export function naturalizeAndSplit(raw: string): string[] {
  return splitIntoUtterances(naturalizeCzechForSpeech(raw));
}

export const SLIDE_PAUSE_MS = 400;
