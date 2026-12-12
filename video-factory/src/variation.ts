import type { EasingName, Grade, RitualMode } from "./types";
import { secondsToFrames } from "./format";
import { mulberry32 } from "./prng";

const EASINGS: EasingName[] = ["smooth", "snap", "drift", "punch"];

export function makeRng(seed: number): () => number {
  return mulberry32(seed >>> 0);
}

export function rollDurationSeconds(rng: () => number): number {
  const center = 12.8 + rng() * 1.4;
  const jitter = (rng() - 0.5) * 1.6;
  const clamped = Math.min(15, Math.max(12, center + jitter));
  return Math.round(clamped * 1000) / 1000;
}

export function rollGrade(rng: () => number): Grade {
  const round = (value: number) => Math.round(value * 1000) / 1000;
  return {
    contrast: round(1.02 + rng() * 0.06),
    saturate: round(0.94 + rng() * 0.12),
    brightness: round(0.98 + rng() * 0.05),
    hueRotate: round((rng() - 0.5) * 12),
  };
}

export function rollEasing(rng: () => number): EasingName {
  const index = Math.min(EASINGS.length - 1, Math.floor(rng() * EASINGS.length));
  return EASINGS[index] ?? "smooth";
}

export function rollMode(rng: () => number): RitualMode {
  return rng() < 0.5 ? "confession" : "wish";
}

export function gradeFilter(grade: Grade): string {
  return `contrast(${grade.contrast}) saturate(${grade.saturate}) brightness(${grade.brightness}) hue-rotate(${grade.hueRotate}deg)`;
}

export type Variation = {
  seed: number;
  seconds: number;
  durationInFrames: number;
  easing: EasingName;
  grade: Grade;
};

export function rollVariation(rng: () => number, range?: { minSeconds: number; maxSeconds: number }): Variation {
  const seed = 1 + Math.floor(rng() * 0x7ffffffe);
  const raw = rollDurationSeconds(rng);
  const seconds = range
    ? Math.round(Math.min(range.maxSeconds, Math.max(range.minSeconds, raw)) * 1000) / 1000
    : raw;
  return {
    seed,
    seconds,
    durationInFrames: secondsToFrames(seconds),
    easing: rollEasing(rng),
    grade: rollGrade(rng),
  };
}
