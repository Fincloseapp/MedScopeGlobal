import type { DiagramId } from "@/lib/protocols/build";

const BASE = "/assets/vialongevita/protocols/exercises";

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

function phases(id: string): [string, string, string, string] {
  return [`${BASE}/${id}-1.jpg`, `${BASE}/${id}-2.jpg`, `${BASE}/${id}-3.jpg`, `${BASE}/${id}-4.jpg`];
}

/**
 * Day-sheet style for every diagram: title + cue live in the card;
 * media is always the clear 1–4 photo sequence (not a single A/B hero panel).
 */
export const EXERCISE_SHEETS: Record<DiagramId, ExerciseSheet> = {
  squat: { phases: phases("squat") },
  hinge: { phases: phases("hinge") },
  bridge: { phases: phases("bridge") },
  calf: { phases: phases("calf") },
  abduct: { phases: phases("abduct") },
  zone2: {
    phases: phases("zone2-walk"),
    single: `${BASE}/zone2-bike.jpg`,
    singleLabel: "kolo",
  },
  walk: { phases: phases("walk") },
  thoracic: { phases: phases("thoracic") },
  press: { phases: phases("press") },
  row: { phases: phases("row") },
  wallslide: { phases: phases("wallslide") },
  grip: { phases: phases("grip") },
  carry: { phases: phases("carry") },
  catcamel: { phases: phases("catcamel") },
  bird: { phases: phases("bird") },
  deadbug: { phases: phases("deadbug") },
  balance: {
    phases: phases("balance"),
    altPhases: phases("balance-front"),
    altLabel: "zepředu",
  },
  interval: { phases: phases("walk") },
  sitstand: { phases: phases("squat") },
  ankle: { phases: phases("calf") },
};

export function sheetFor(diagram: DiagramId): ExerciseSheet {
  return EXERCISE_SHEETS[diagram] ?? EXERCISE_SHEETS.squat;
}
