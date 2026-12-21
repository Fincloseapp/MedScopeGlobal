function wordsOf(text: string): string[] {
  return text
    .split(/\s+/)
    .map((word) => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""))
    .filter((word) => word.length > 0);
}

/** On-screen line: at most 7 words of the existing copy, with 1–2 highlights. */
export function kineticSubtitle(text: string, hints: string[]): { line: string; highlights: string[] } {
  const words = wordsOf(text);
  const count = Math.min(7, words.length);
  const taken = words.slice(0, count);
  const line = taken.join(" ");
  const hintWords = new Set(hints.flatMap((hint) => wordsOf(hint).map((word) => word.toLowerCase())));
  const hits = taken.filter((word) => hintWords.has(word.toLowerCase())).slice(0, 2);
  const highlights = hits.length > 0 ? hits : taken.slice(1, 2);
  return { line, highlights };
}
