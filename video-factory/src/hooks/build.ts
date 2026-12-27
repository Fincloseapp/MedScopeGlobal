import type { HookCard, RitualMode } from "../types";

type Row = [RitualMode, string, string, string, string, string, string];

export function cards(domain: string, baseTags: string[], rotating: string[], rows: Row[]): HookCard[] {
  return rows.map((row, index) => {
    const [mode, hook, tension, payoff, typed, highlight, comment] = row;
    return {
      hook,
      tension,
      payoff,
      typed,
      highlights: [highlight],
      caption: `${hook} ${payoff} ${domain}`,
      firstComment: comment,
      hashtags: [...baseTags, rotating[index % rotating.length] ?? baseTags[0] ?? "#video"],
      mode,
    };
  });
}
