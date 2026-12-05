import type { DiagramId } from "@/lib/protocols/build";

const BASE = "/assets/vialongevita/protocols/exercises";

export type ExerciseSheet = {
  /** Four large phase panels (steps 1–4) from day3–4 sheets. */
  phases?: [string, string, string, string];
  /** Optional alternate sequence (e.g. front balance view). */
  altPhases?: [string, string, string, string];
  altLabel?: string;
  /** Large hero panel from male-panels-v1 (or zone2 bike). */
  single?: string;
  singleLabel?: string;
  /** Second hero (zone2 walk+bike). */
  altSingle?: string;
  altSingleLabel?: string;
};

function phases(id: string): [string, string, string, string] {
  return [`${BASE}/${id}-1.jpg`, `${BASE}/${id}-2.jpg`, `${BASE}/${id}-3.jpg`, `${BASE}/${id}-4.jpg`];
}

function panel(id: string): string {
  return `${BASE}/${id}-panel.jpg`;
}

/**
 * male-panels-v1 → squat / hinge / bridge / calf / abduct / zone2 / walk / thoracic
 * day3–4 photo-seq → press / row / wallslide / grip / carry / catcamel / bird / deadbug / balance
 */
export const EXERCISE_SHEETS: Record<DiagramId, ExerciseSheet> = {
  squat: { single: panel("squat"), singleLabel: "panel" },
  hinge: { single: panel("hinge"), singleLabel: "panel" },
  bridge: { single: panel("bridge"), singleLabel: "panel" },
  calf: { single: panel("calf"), singleLabel: "panel" },
  abduct: { single: panel("abduct"), singleLabel: "panel" },
  zone2: {
    single: `${BASE}/zone2-walk-panel.jpg`,
    singleLabel: "chůze",
    altSingle: `${BASE}/zone2-bike.jpg`,
    altSingleLabel: "kolo",
  },
  walk: { single: panel("walk"), singleLabel: "panel" },
  thoracic: { single: panel("thoracic"), singleLabel: "panel" },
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
  interval: { single: panel("walk"), singleLabel: "panel" },
  sitstand: { single: panel("squat"), singleLabel: "panel" },
  ankle: { single: panel("calf"), singleLabel: "panel" },
};

export function sheetFor(diagram: DiagramId): ExerciseSheet {
  return EXERCISE_SHEETS[diagram] ?? EXERCISE_SHEETS.squat;
}
