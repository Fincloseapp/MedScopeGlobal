import type { AudioEngine, RitualMode } from "../types";
import { findChrome } from "./chrome";
import { renderLavfiBed } from "./lavfi";
import { writePcmBed } from "./pcm";
import { renderWebAudioBed } from "./webAudio";

export type AudioPreference = "auto" | AudioEngine;

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "unknown error";
}

export async function synthesizeBed(options: {
  duration: number;
  seed: number;
  outPath: string;
  prefer?: AudioPreference;
  chrome?: string | null;
  ritual?: RitualMode;
}): Promise<AudioEngine> {
  const prefer = options.prefer ?? "auto";
  const chrome = options.chrome === undefined ? findChrome() : options.chrome;
  const tryWeb = prefer === "auto" || prefer === "webaudio";
  const tryLavfi = prefer === "auto" || prefer === "lavfi";
  const tryPcm = prefer === "auto" || prefer === "pcm";

  if (tryWeb && chrome) {
    try {
      await renderWebAudioBed(chrome, options.duration, options.seed, options.outPath, options.ritual);
      return "webaudio";
    } catch (error) {
      if (prefer === "webaudio") throw error;
      console.warn(`Web Audio offline render failed (${messageOf(error)}). Trying ffmpeg lavfi.`);
    }
  } else if (prefer === "webaudio") {
    throw new Error("Web Audio render needs Chrome. Set CHROME_PATH.");
  }

  if (tryLavfi) {
    try {
      await renderLavfiBed(options.duration, options.seed, options.outPath, options.ritual);
      return "lavfi";
    } catch (error) {
      if (prefer === "lavfi") throw error;
      console.warn(`ffmpeg lavfi failed (${messageOf(error)}). Using in-process PCM.`);
    }
  }

  if (tryPcm) {
    writePcmBed(options.duration, options.seed, options.outPath, options.ritual);
    return "pcm";
  }
  throw new Error(`No audio engine matched preference ${prefer}`);
}
