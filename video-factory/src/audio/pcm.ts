import fs from "node:fs";
import { mulberry32 } from "../prng";
import { encodeWavStereo } from "./wav";

export function synthesizePcm(duration: number, seed: number, sampleRate = 44100): Buffer {
  const frames = Math.max(1, Math.floor(duration * sampleRate));
  const left = new Float32Array(frames);
  const right = new Float32Array(frames);
  const rng = mulberry32(seed);
  const fundamental = 528 + ((seed % 9) - 4) * 0.35;
  const harmonics = [1, 2, 3, 4];
  const gains = [0.16, 0.07, 0.035, 0.016];
  const crackles: Array<{ at: number; length: number; amp: number }> = [];
  const crackleCount = Math.floor(duration * (14 + (seed % 6)));
  for (let index = 0; index < crackleCount; index += 1) {
    crackles.push({
      at: Math.floor(rng() * frames),
      length: 40 + Math.floor(rng() * 280),
      amp: 0.15 + rng() * 0.45,
    });
  }
  const whooshes = whooshTimes(duration, rng);

  for (let index = 0; index < frames; index += 1) {
    const time = index / sampleRate;
    const env = Math.min(1, time / 0.35) * Math.min(1, Math.max(0, (duration - time) / 0.45));
    let sample = 0;
    harmonics.forEach((harmonic, harmonicIndex) => {
      sample += Math.sin(2 * Math.PI * fundamental * harmonic * time) * (gains[harmonicIndex] ?? 0);
    });
    sample *= env;
    left[index] = sample;
    right[index] = sample * 0.96 + Math.sin(2 * Math.PI * (fundamental + 0.4) * time) * 0.02 * env;
  }

  for (const crackle of crackles) {
    for (let step = 0; step < crackle.length; step += 1) {
      const index = crackle.at + step;
      if (index < 0 || index >= frames) continue;
      const time = index / sampleRate;
      const swell = time > duration * 0.55 && time < duration * 0.86 ? 1.6 : 1;
      const burst = Math.exp(-step / 28) * (rng() * 2 - 1) * crackle.amp * 0.35 * swell;
      left[index] = (left[index] ?? 0) + burst;
      right[index] = (right[index] ?? 0) + burst * 0.85;
    }
  }

  for (const spot of whooshes) {
    const start = Math.floor(Math.max(0, spot) * sampleRate);
    const length = Math.floor(sampleRate * 0.7);
    for (let step = 0; step < length; step += 1) {
      const index = start + step;
      if (index >= frames) break;
      const t = step / length;
      const envelope = Math.sin(Math.PI * t) ** 1.4;
      const freq = 180 * (1 - t) + 2400 * t;
      const tone = Math.sin(2 * Math.PI * freq * (step / sampleRate)) * (rng() * 0.4 + 0.6);
      const noise = (rng() * 2 - 1) * 0.5;
      const whoosh = (tone * 0.35 + noise) * envelope * 0.12;
      left[index] = (left[index] ?? 0) + whoosh;
      right[index] = (right[index] ?? 0) + whoosh * 0.9;
    }
  }

  for (let index = 0; index < frames; index += 1) {
    left[index] = Math.tanh((left[index] ?? 0) * 1.3);
    right[index] = Math.tanh((right[index] ?? 0) * 1.3);
  }
  return encodeWavStereo(left, right, sampleRate);
}

export function writePcmBed(duration: number, seed: number, outPath: string): void {
  fs.writeFileSync(outPath, synthesizePcm(duration, seed));
}

function whooshTimes(duration: number, rng: () => number): number[] {
  return [0.1, 0.34, 0.62, 0.84].map((spot) => Math.max(0, spot + (rng() - 0.5) * 0.05) * duration);
}

export function pcmWhooshTimes(duration: number, seed: number): number[] {
  const rng = mulberry32(seed);
  const crackleCount = Math.floor(duration * (14 + (seed % 6)));
  for (let index = 0; index < crackleCount; index += 1) {
    rng();
    rng();
    rng();
  }
  return whooshTimes(duration, rng);
}
