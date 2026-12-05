import type { DiagramId } from "@/lib/protocols/build";

const BASE = "/assets/vialongevita/protocols/exercises";
const FEMALE_BASE = `${BASE}/female`;

export type ExerciseSheet = {
  /** Four large phase panels (steps 1–4) — primary “day sheet” layout. */
  phases?: [string, string, string, string];
  /** Optional alternate sequence (e.g. front balance view). */
  altPhases?: [string, string, string, string];
  altLabel?: string;
  /** Optional second sequence (zone2 bike as a companion strip). */
  companionPhases?: [string, string, string, string];
  companionLabel?: string;
  /** Rare single still (e.g. bike hero when no 1–4 crop exists). */
  single?: string;
  singleLabel?: string;
};

function phases(id: string, base: string = BASE): [string, string, string, string] {
  return [`${base}/${id}-1.jpg`, `${base}/${id}-2.jpg`, `${base}/${id}-3.jpg`, `${base}/${id}-4.jpg`];
}

function catalog(base: string): Record<DiagramId, ExerciseSheet> {
  return {
    squat: { phases: phases("squat", base) },
    hinge: { phases: phases("hinge", base) },
    bridge: { phases: phases("bridge", base) },
    calf: { phases: phases("calf", base) },
    abduct: { phases: phases("abduct", base) },
    zone2: {
      phases: phases("zone2-walk", base),
      single: `${base}/zone2-bike.jpg`,
      singleLabel: "kolo",
    },
    walk: { phases: phases("walk", base) },
    thoracic: { phases: phases("thoracic", base) },
    press: { phases: phases("press", base) },
    row: { phases: phases("row", base) },
    wallslide: { phases: phases("wallslide", base) },
    grip: { phases: phases("grip", base) },
    carry: { phases: phases("carry", base) },
    catcamel: { phases: phases("catcamel", base) },
    bird: { phases: phases("bird", base) },
    deadbug: { phases: phases("deadbug", base) },
    balance: {
      phases: phases("balance", base),
      altPhases: phases("balance-front", base),
      altLabel: "zepředu",
    },
    interval: { phases: phases("walk", base) },
    sitstand: { phases: phases("squat", base) },
    ankle: { phases: phases("calf", base) },
  };
}

/**
 * Day-sheet style for every diagram: title + cue live in the card;
 * media is always the clear 1–4 photo sequence (not a single A/B hero panel).
 */
export const EXERCISE_SHEETS: Record<DiagramId, ExerciseSheet> = catalog(BASE);
export const EXERCISE_SHEETS_FEMALE: Record<DiagramId, ExerciseSheet> = catalog(FEMALE_BASE);

export function sheetFor(diagram: DiagramId, gender?: string): ExerciseSheet {
  const sheets = gender === "female" ? EXERCISE_SHEETS_FEMALE : EXERCISE_SHEETS;
  return sheets[diagram] ?? sheets.squat;
}
