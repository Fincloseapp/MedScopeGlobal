import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mulberry32 } from "../prng";
import type { RitualMode } from "../types";

const exec = promisify(execFile);

export function lavfiGraph(duration: number, seed: number, ritual?: RitualMode): string {
  const rng = mulberry32(seed);
  const fundamental = (528 + ((seed % 9) - 4) * 0.35).toFixed(2);
  const fadeOut = Math.max(0.2, duration - 0.45).toFixed(3);
  const delays = [0.08, 0.32, 0.58, 0.8].map((spot) => Math.max(0, Math.round((spot + (rng() - 0.5) * 0.04) * duration * 1000)));
  const whoosh = (index: number, frequency: number) => {
    const delay = delays[index] ?? 0;
    return `[w${index}]atrim=0:0.85,asetpts=PTS-STARTPTS,bandpass=f=${frequency}:width_type=q:w=0.7,afade=t=in:d=0.1,afade=t=out:st=0.4:d=0.4,volume=0.22,adelay=${delay}|${delay}[who${index}]`;
  };
  return [
    `[0:a]volume=0.20,afade=t=in:d=0.35,afade=t=out:st=${fadeOut}:d=0.4[h0]`,
    `[1:a]volume=0.08,afade=t=in:d=0.4,afade=t=out:st=${fadeOut}:d=0.4[h1]`,
    `[2:a]volume=0.04,afade=t=in:d=0.45,afade=t=out:st=${fadeOut}:d=0.4[h2]`,
    `[3:a]volume=0.018,afade=t=in:d=0.5,afade=t=out:st=${fadeOut}:d=0.4[h3]`,
    `[4:a]highpass=f=1400,lowpass=f=7000,volume=${ritual === "confession" ? "0.07+0.22*between(t\\,5.5\\,10.5)" : "0.07"},afade=t=in:d=0.15,afade=t=out:st=${fadeOut}:d=0.35[cr]`,
    `[5:a]asplit=4[w0][w1][w2][w3]`,
    whoosh(0, 640),
    whoosh(1, 980),
    whoosh(2, 1400),
    whoosh(3, 520),
    `[6:a]afade=t=in:d=0.004,afade=t=out:st=0.01:d=0.06,lowpass=f=90,volume=2.4[hit]`,
    ...(ritual === "wish" && duration > 10.5
      ? ["[7:a]afade=t=in:st=5.5:d=1.1,afade=t=out:st=9.2:d=1.2,volume=0.36[swell]"]
      : []),
    `[h0][h1][h2][h3][cr][who0][who1][who2][who3][hit]${ritual === "wish" && duration > 10.5 ? "[swell]" : ""}amix=inputs=${ritual === "wish" && duration > 10.5 ? 11 : 10}:normalize=0:duration=longest,alimiter=limit=0.95:level=false,pan=stereo|c0=c0|c1=0.92*c0,atrim=0:${duration.toFixed(3)},asetpts=PTS-STARTPTS[out]`,
  ].join(";");
}

export async function renderLavfiBed(duration: number, seed: number, outPath: string, ritual?: RitualMode): Promise<void> {
  const fundamental = 528 + ((seed % 9) - 4) * 0.35;
  const seconds = duration.toFixed(3);
  const tone = (frequency: number) => `sine=frequency=${frequency.toFixed(2)}:sample_rate=44100`;
  await exec(
    "ffmpeg",
    [
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      "-f",
      "lavfi",
      "-t",
      seconds,
      "-i",
      tone(fundamental),
      "-f",
      "lavfi",
      "-t",
      seconds,
      "-i",
      tone(fundamental * 2),
      "-f",
      "lavfi",
      "-t",
      seconds,
      "-i",
      tone(fundamental * 3),
      "-f",
      "lavfi",
      "-t",
      seconds,
      "-i",
      tone(fundamental * 4),
      "-f",
      "lavfi",
      "-t",
      seconds,
      "-i",
      "anoisesrc=color=pink:sample_rate=44100:amplitude=1",
      "-f",
      "lavfi",
      "-t",
      seconds,
      "-i",
      "anoisesrc=color=white:sample_rate=44100:amplitude=1",
      "-f",
      "lavfi",
      "-t",
      seconds,
      "-i",
      "sine=frequency=46:sample_rate=44100",
      ...(ritual === "wish" && duration > 10.5
        ? ["-f", "lavfi", "-t", seconds, "-i", "sine=frequency=528:sample_rate=44100"]
        : []),
      "-filter_complex",
      lavfiGraph(duration, seed, ritual),
      "-map",
      "[out]",
      "-c:a",
      "pcm_s16le",
      outPath,
    ],
    { maxBuffer: 8 * 1024 * 1024 },
  );
}
