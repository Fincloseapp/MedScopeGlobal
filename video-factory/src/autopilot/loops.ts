import { FPS, HEIGHT, WIDTH } from "../format";

export const LOOP_SECONDS = 13;
export const LOOP_FRAMES = LOOP_SECONDS * FPS;
export const LOOP_PREFIX = "base-loops/";
export const CURSOR_KEY = "autopilot/cursor.json";
export const PUBLISH_BRANDS = ["burnorwish", "vialongevita"] as const;
export type PublishBrand = (typeof PUBLISH_BRANDS)[number];
export const VIDEOS_BUCKET_NAME = "synaptica-videos";

export type LoopMode = "burn" | "wish" | "editorial";

export type BaseLoop = {
  id: string;
  mode: LoopMode;
  /** Ritual bed: burn uses the fire crackle, wish uses the 528 Hz swell. */
  ritual: "confession" | "wish";
  seed: number;
};

/** Ten text-free plates. Five burn, then five wish. */
export const BASE_LOOPS: readonly BaseLoop[] = [
  { id: "burn-01", mode: "burn", ritual: "confession", seed: 1101 },
  { id: "burn-02", mode: "burn", ritual: "confession", seed: 1202 },
  { id: "burn-03", mode: "burn", ritual: "confession", seed: 1303 },
  { id: "burn-04", mode: "burn", ritual: "confession", seed: 1404 },
  { id: "burn-05", mode: "burn", ritual: "confession", seed: 1505 },
  { id: "wish-01", mode: "wish", ritual: "wish", seed: 2101 },
  { id: "wish-02", mode: "wish", ritual: "wish", seed: 2202 },
  { id: "wish-03", mode: "wish", ritual: "wish", seed: 2303 },
  { id: "wish-04", mode: "wish", ritual: "wish", seed: 2404 },
  { id: "wish-05", mode: "wish", ritual: "wish", seed: 2505 },
];

/** Text-free editorial plates for Via Longe Vita. */
export const VITA_LOOPS: readonly BaseLoop[] = [
  { id: "vita-01", mode: "editorial", ritual: "wish", seed: 3101 },
  { id: "vita-02", mode: "editorial", ritual: "wish", seed: 3202 },
  { id: "vita-03", mode: "editorial", ritual: "wish", seed: 3303 },
  { id: "vita-04", mode: "editorial", ritual: "wish", seed: 3404 },
  { id: "vita-05", mode: "editorial", ritual: "wish", seed: 3505 },
];

export type PublishPayload = {
  brand: PublishBrand;
  mode: LoopMode;
  loopKey: string;
  batchKey: string;
  stamp: string;
  createdAt: string;
  textFree: true;
  seconds: typeof LOOP_SECONDS;
  width: typeof WIDTH;
  height: typeof HEIGHT;
  fps: typeof FPS;
};

export function loopObjectKey(id: string): string {
  return `${LOOP_PREFIX}${id}.mp4`;
}

export function modeFromLoopKey(key: string): LoopMode {
  const name = key.split("/").pop() ?? key;
  if (name.startsWith("vita")) return "editorial";
  return name.startsWith("wish") ? "wish" : "burn";
}

export function brandOfLoopKey(key: string): PublishBrand {
  return modeFromLoopKey(key) === "editorial" ? "vialongevita" : "burnorwish";
}

export function catalogLoopKeys(brand: PublishBrand): string[] {
  const loops = brand === "vialongevita" ? VITA_LOOPS : BASE_LOOPS;
  return loops.map((loop) => loopObjectKey(loop.id));
}

export function pragueStamp(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Prague",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const read = (type: Intl.DateTimeFormatPartTypes) => (parts.find((part) => part.type === type)?.value ?? "00").padStart(2, "0");
  return `${read("year")}-${read("month")}-${read("day")}_${read("hour")}-${read("minute")}`;
}

export function batchObjectKey(brand: PublishBrand, stamp: string): string {
  return `batches/${brand}/${stamp}.json`;
}

export function pickLoopKey(keys: readonly string[], index: number): string | null {
  if (keys.length === 0) return null;
  const sorted = [...keys].sort();
  const at = ((index % sorted.length) + sorted.length) % sorted.length;
  return sorted[at] ?? null;
}
