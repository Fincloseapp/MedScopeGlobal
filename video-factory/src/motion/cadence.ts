import { mulberry32 } from "../prng";

export function buildCadence(text: string, seed: number, frames: number): number[] {
  const rng = mulberry32(seed);
  const weights: number[] = [];
  for (const char of text) {
    let weight = 0.85 + rng() * 0.7;
    if (char === " ") weight += 0.55;
    if (",;:".includes(char)) weight += 2.6;
    if (".!?".includes(char)) weight += 5.4;
    if (rng() < 0.08) weight += 3.4;
    if (rng() < 0.12) weight *= 0.42;
    weights.push(Math.max(0.25, weight));
  }
  const total = weights.reduce((sum, weight) => sum + weight, 0) || 1;
  const span = Math.max(1, frames);
  let acc = 0;
  return weights.map((weight) => {
    acc += weight;
    return Math.min(span, Math.max(0, Math.round((acc / total) * span)));
  });
}

export function visibleCount(text: string, frame: number, start: number, end: number, seed: number): number {
  if (frame <= start) return 0;
  const span = Math.max(1, end - start);
  if (frame >= end) return text.length;
  const marks = buildCadence(text, seed, span);
  const local = frame - start;
  let count = 0;
  for (let index = 0; index < marks.length; index += 1) {
    if ((marks[index] ?? span) <= local) count = index + 1;
  }
  return count;
}
