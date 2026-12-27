export type TextToken = {
  words: string[];
  marked: boolean;
  wordIndex: number;
};

function normalize(word: string): string {
  return word.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
}

export function markPhrases(text: string, phrases: string[]): TextToken[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lower = words.map((word) => normalize(word));
  const marks = new Array<boolean>(words.length).fill(false);
  const targets = phrases
    .map((phrase) => phrase.trim().toLowerCase().split(/\s+/).filter(Boolean))
    .filter((parts) => parts.length > 0)
    .sort((a, b) => b.join(" ").length - a.join(" ").length);

  for (const parts of targets) {
    for (let index = 0; index <= words.length - parts.length; index += 1) {
      const fits = parts.every((part, offset) => !marks[index + offset] && lower[index + offset] === part);
      if (!fits) continue;
      for (let offset = 0; offset < parts.length; offset += 1) marks[index + offset] = true;
    }
  }

  const tokens: TextToken[] = [];
  for (let index = 0; index < words.length; index += 1) {
    const word = words[index];
    if (!word) continue;
    const marked = marks[index] ?? false;
    const previous = tokens[tokens.length - 1];
    if (previous && previous.marked === marked) {
      previous.words.push(word);
    } else {
      tokens.push({ words: [word], marked, wordIndex: index });
    }
  }
  return tokens;
}
