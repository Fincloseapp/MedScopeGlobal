export const FPS = 30;
export const WIDTH = 1080;
export const HEIGHT = 1920;

export function pragueDay(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Prague",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function secondsToFrames(seconds: number): number {
  return Math.max(1, Math.round(seconds * FPS));
}

export function padVideoIndex(index: number): string {
  return String(index).padStart(2, "0");
}
