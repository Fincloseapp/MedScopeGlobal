import type { ProtocolAge, ProtocolGender } from "@/lib/protocols/build";

export type ActivityLevel = "low" | "moderate" | "high";
export type BodyShape = "narrow" | "balanced" | "wider";
export type WorkType = "desk" | "mixed" | "physical";

export type BodyProfile = {
  heightCm: number;
  weightKg: number;
  targetKg: number;
  ageYears: number;
  sex: ProtocolGender;
  activity: ActivityLevel;
  shape: BodyShape;
  work: WorkType;
  sleepHours: number;
  aim: string;
};

export type BmiBand = "under" | "range" | "over" | "high";
export type EnergyDirection = "lose" | "gain" | "hold";
export type DossierNoteId =
  | "desk"
  | "mixed"
  | "physical"
  | "sleepLow"
  | "sleepOk"
  | "bmiUnder"
  | "bmiRange"
  | "bmiOver"
  | "bmiHigh"
  | "shapeNarrow"
  | "shapeBalanced"
  | "shapeWider"
  | "lowBmiNoCut";

export type PersonalDose = {
  sets: string;
  rpe: string;
  rest: string;
  reasons: Array<"sleep" | "bmi">;
};

export type BodyDossier = {
  profile: BodyProfile;
  bmi: number;
  band: BmiBand;
  bmr: number;
  tdee: number;
  suggested: number;
  proteinG: number;
  direction: EnergyDirection;
  code: string;
  age: ProtocolAge | null;
  notes: DossierNoteId[];
  factor: number;
};

const PROFILE_KEY = "vlv_body_profile_v1";
const BADGE_KEY = "vlv_protocol_badges_v1";

export function ageBand(years: number): ProtocolAge | null {
  if (!Number.isFinite(years) || years < 18) return null;
  if (years <= 39) return "18-39";
  if (years <= 59) return "40-59";
  return "60+";
}

export function isBodyProfile(value: unknown): value is BodyProfile {
  if (!value || typeof value !== "object") return false;
  const row = value as BodyProfile;
  return (
    Number.isFinite(row.heightCm) &&
    Number.isFinite(row.weightKg) &&
    Number.isFinite(row.targetKg) &&
    Number.isFinite(row.ageYears) &&
    Number.isFinite(row.sleepHours) &&
    (row.sex === "female" || row.sex === "male") &&
    (row.activity === "low" || row.activity === "moderate" || row.activity === "high") &&
    (row.shape === "narrow" || row.shape === "balanced" || row.shape === "wider") &&
    (row.work === "desk" || row.work === "mixed" || row.work === "physical") &&
    typeof row.aim === "string"
  );
}

export function profileInRange(profile: BodyProfile): boolean {
  return (
    profile.heightCm >= 140 &&
    profile.heightCm <= 220 &&
    profile.weightKg >= 40 &&
    profile.weightKg <= 220 &&
    profile.targetKg >= 40 &&
    profile.targetKg <= 220 &&
    profile.ageYears >= 18 &&
    profile.ageYears <= 90 &&
    profile.sleepHours >= 4 &&
    profile.sleepHours <= 12 &&
    profile.aim.length <= 160
  );
}

export function bmiOf(weightKg: number, heightCm: number): number {
  const meters = heightCm / 100;
  return weightKg / (meters * meters);
}

export function bmiBand(bmi: number): BmiBand {
  if (bmi < 18.5) return "under";
  if (bmi < 25) return "range";
  if (bmi < 30) return "over";
  return "high";
}

/** Mifflin–St Jeor, kcal/day. Sex is the equation constant, not a diagnosis. */
export function bmrMifflin(profile: Pick<BodyProfile, "sex" | "weightKg" | "heightCm" | "ageYears">): number {
  const base = 10 * profile.weightKg + 6.25 * profile.heightCm - 5 * profile.ageYears;
  return base + (profile.sex === "male" ? 5 : -161);
}

export function activityFactor(activity: ActivityLevel, work: WorkType): number {
  const base = activity === "low" ? 1.35 : activity === "high" ? 1.72 : 1.55;
  const shift = work === "desk" ? -0.05 : work === "physical" ? 0.08 : 0;
  return Math.min(1.9, Math.max(1.2, base + shift));
}

export function planCode(profile: BodyProfile): string {
  const raw = [
    Math.round(profile.heightCm),
    Math.round(profile.weightKg * 10),
    Math.round(profile.targetKg * 10),
    profile.ageYears,
    Math.round(profile.sleepHours * 10),
    profile.sex,
    profile.activity,
    profile.shape,
    profile.work,
  ].join("|");
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i += 1) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `VL-${(hash >>> 0).toString(36).toUpperCase().padStart(6, "0").slice(-6)}`;
}

export function buildDossier(profile: BodyProfile): BodyDossier | null {
  if (!profileInRange(profile)) return null;
  const bmi = bmiOf(profile.weightKg, profile.heightCm);
  const band = bmiBand(bmi);
  const bmr = bmrMifflin(profile);
  const factor = activityFactor(profile.activity, profile.work);
  const tdee = bmr * factor;
  const floor = profile.sex === "female" ? 1500 : 1700;
  const gap = profile.weightKg - profile.targetKg;
  let direction: EnergyDirection = "hold";
  let suggested = tdee;
  const notes: DossierNoteId[] = [profile.work, profile.sleepHours < 7 ? "sleepLow" : "sleepOk"];

  if (band === "under") notes.push("bmiUnder");
  else if (band === "over") notes.push("bmiOver");
  else if (band === "high") notes.push("bmiHigh");
  else notes.push("bmiRange");

  if (profile.shape === "narrow") notes.push("shapeNarrow");
  else if (profile.shape === "wider") notes.push("shapeWider");
  else notes.push("shapeBalanced");

  if (band === "under" && gap > 1) {
    notes.push("lowBmiNoCut");
    suggested = tdee;
    direction = "hold";
  } else if (gap > 1) {
    direction = "lose";
    suggested = Math.max(floor, tdee - 400, bmr);
  } else if (gap < -1) {
    direction = "gain";
    suggested = tdee + 250;
  }

  const proteinPerKg = band === "under" ? 1.6 : band === "high" ? 1.4 : 1.5;

  return {
    profile,
    bmi,
    band,
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    suggested: Math.round(suggested),
    proteinG: Math.round(profile.weightKg * proteinPerKg),
    direction,
    code: planCode(profile),
    age: ageBand(profile.ageYears),
    notes,
    factor,
  };
}

export function applyPersonalDose(
  dose: { sets: string; rpe: string; rest: string },
  dossier: BodyDossier | null
): PersonalDose {
  if (!dossier) return { ...dose, reasons: [] };
  const reasons: PersonalDose["reasons"] = [];
  let rpe = dose.rpe;
  let rest = dose.rest;
  if (dossier.profile.sleepHours < 7) {
    rpe = dose.rpe.replace(/\d+(?:[.,]\d+)?/g, (token) => {
      const value = Number(token.replace(",", "."));
      if (!Number.isFinite(value)) return token;
      return String(Math.max(3, value - 1));
    });
    reasons.push("sleep");
  }
  if (dossier.band === "high" && /\d/.test(dose.rest)) {
    rest = dose.rest.replace(/(\d+)/, (token) => String(Number(token) + 30));
    reasons.push("bmi");
  }
  return { sets: dose.sets, rpe, rest, reasons };
}

export function readStoredProfile(): BodyProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isBodyProfile(parsed) && profileInRange(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function writeStoredProfile(profile: BodyProfile): void {
  window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
}

export function readBadges(): number[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(BADGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((n) => n === 1 || n === 3 || n === 7 || n === 14) : [];
  } catch {
    return [];
  }
}

export function awardBadge(streak: number): number | null {
  const mark = streak >= 14 ? 14 : streak >= 7 ? 7 : streak >= 3 ? 3 : streak >= 1 ? 1 : null;
  if (mark == null || typeof window === "undefined") return mark;
  const owned = new Set(readBadges());
  owned.add(mark);
  window.localStorage.setItem(BADGE_KEY, JSON.stringify([...owned].sort((a, b) => a - b)));
  return mark;
}
