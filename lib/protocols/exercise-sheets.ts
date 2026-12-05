import type { DiagramId } from "@/lib/protocols/build";

const BASE = "/assets/vialongevita/protocols/exercises";

export type ExerciseSheet = {
  /** Primary instructional strip (4-phase photo/render sequence). */
  src: string;
  /** Optional second strip (e.g. bike, side-lying, front balance). */
  altSrc?: string;
  altLabel?: string;
};

/**
 * Source-of-truth crops from day1–4 photo-seq + zone2 bike panel.
 * These replace Flow SVG stick figures on protokoly cards.
 */
export const EXERCISE_SHEETS: Record<DiagramId, ExerciseSheet> = {
  squat: { src: `${BASE}/squat.jpg` },
  hinge: { src: `${BASE}/hinge.jpg` },
  bridge: { src: `${BASE}/bridge.jpg` },
  calf: { src: `${BASE}/calf.jpg` },
  abduct: { src: `${BASE}/abduct.jpg`, altSrc: `${BASE}/abduct-alt.jpg`, altLabel: "vleže" },
  zone2: {
    src: `${BASE}/zone2-walk.jpg`,
    altSrc: `${BASE}/zone2-bike.jpg`,
    altLabel: "kolo",
  },
  walk: { src: `${BASE}/walk.jpg` },
  thoracic: { src: `${BASE}/thoracic.jpg` },
  press: { src: `${BASE}/press.jpg` },
  row: { src: `${BASE}/row.jpg` },
  wallslide: { src: `${BASE}/wallslide.jpg` },
  grip: { src: `${BASE}/grip.jpg` },
  carry: { src: `${BASE}/carry.jpg` },
  catcamel: { src: `${BASE}/catcamel.jpg` },
  bird: { src: `${BASE}/bird.jpg` },
  deadbug: { src: `${BASE}/deadbug.jpg` },
  balance: {
    src: `${BASE}/balance.jpg`,
    altSrc: `${BASE}/balance-front.jpg`,
    altLabel: "zepředu",
  },
  // Closest instructional strips for variants not on the day sheets.
  interval: { src: `${BASE}/walk.jpg` },
  sitstand: { src: `${BASE}/squat.jpg` },
  ankle: { src: `${BASE}/calf.jpg` },
};

export function sheetFor(diagram: DiagramId): ExerciseSheet {
  return EXERCISE_SHEETS[diagram] ?? EXERCISE_SHEETS.squat;
}
