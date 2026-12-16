import { protocolCopy, protocolExercise } from "@/lib/protocols/copy";
import type { MagazineLang } from "@/lib/protocols/locale";
import { magazineLang } from "@/lib/protocols/locale";

export type ProtocolGender = "female" | "male";
export type ProtocolAge = "18-39" | "40-59" | "60+";
export type ProtocolEnvironment = "bodyweight" | "dumbbells" | "gym";
export type ProtocolGoal = "longevity" | "spine" | "vo2";
export type DiagramId =
  | "squat"
  | "hinge"
  | "bridge"
  | "calf"
  | "abduct"
  | "press"
  | "row"
  | "carry"
  | "wallslide"
  | "zone2"
  | "interval"
  | "walk"
  | "thoracic"
  | "bird"
  | "deadbug"
  | "balance"
  | "sitstand"
  | "ankle"
  | "grip"
  | "catcamel";

export type ProtocolSelection = {
  gender: ProtocolGender;
  age: ProtocolAge;
  env: ProtocolEnvironment;
  goal: ProtocolGoal;
};

export type ProtocolExercise = {
  id: string;
  name: string;
  sets: string;
  rpe: string;
  rest: string;
  cue: string;
  diagram: DiagramId;
};

export type ProtocolDay = {
  week: 1 | 2 | 3 | 4;
  day: 1 | 2 | 3 | 4;
  title: string;
  free: boolean;
  exercises: ProtocolExercise[];
};

export type BuiltProtocol = {
  selection: ProtocolSelection;
  locale: MagazineLang;
  ageTitle: string;
  notes: string[];
  weeks: Array<{
    week: 1 | 2 | 3 | 4;
    title: string;
    lead: string;
    days: ProtocolDay[];
  }>;
};

const ENV_PREFIX: Record<ProtocolEnvironment, string> = {
  bodyweight: "bw",
  dumbbells: "db",
  gym: "gym",
};

const DIAGRAM: Record<string, DiagramId> = {
  squat: "squat",
  hinge: "hinge",
  press: "press",
  row: "row",
  carry: "carry",
  bridge: "bridge",
  calf: "calf",
  abduct: "abduct",
  wallslide: "wallslide",
  zone2: "zone2",
  intervals: "interval",
  "intervals-gentle": "interval",
  walk: "walk",
  thoracic: "thoracic",
  birddog: "bird",
  deadbug: "deadbug",
  balance: "balance",
  sitstand: "sitstand",
  ankle: "ankle",
  grip: "grip",
  catcamel: "catcamel",
};

type DoseKind = "strength" | "power" | "zone" | "interval" | "gentle" | "mobility" | "balance" | "walk";

function kindOf(id: string): DoseKind {
  if (id === "sitstand") return "power";
  if (id === "zone2") return "zone";
  if (id === "intervals") return "interval";
  if (id === "intervals-gentle") return "gentle";
  if (id === "walk") return "walk";
  if (id === "balance") return "balance";
  if (
    id === "thoracic" ||
    id === "birddog" ||
    id === "deadbug" ||
    id === "catcamel" ||
    id === "ankle" ||
    id === "wallslide"
  ) {
    return "mobility";
  }
  return "strength";
}

function diagramOf(id: string): DiagramId {
  const stem = id.includes("-") ? id.slice(id.indexOf("-") + 1) : id;
  return DIAGRAM[stem] ?? DIAGRAM[id] ?? "squat";
}

const SIDE: Record<MagazineLang, string> = {
  cs: "strana",
  en: "side",
  de: "Seite",
  sk: "strana",
};

function dose(
  week: number,
  age: ProtocolAge,
  kind: DoseKind,
  side: string
): { sets: string; rpe: string; rest: string } {
  const older = age === "60+";
  const mid = age === "40-59";
  if (kind === "zone") {
    const minutes = older ? [20, 25, 25, 20] : mid ? [25, 30, 35, 30] : [25, 35, 40, 30];
    return { sets: `1 × ${minutes[week - 1]} min`, rpe: older ? "4" : "4–5", rest: "—" };
  }
  if (kind === "interval") {
    const work = [2, 3, 4, 3][week - 1];
    return { sets: `4 × ${work} min`, rpe: week === 3 ? "8" : "7–8", rest: "3 min" };
  }
  if (kind === "gentle") {
    const rounds = [6, 8, 8, 6][week - 1];
    return { sets: `${rounds} × 1 min`, rpe: "6", rest: "2 min" };
  }
  if (kind === "walk") {
    const minutes = [10, 12, 15, 12][week - 1];
    return { sets: `1 × ${minutes} min`, rpe: "3–4", rest: "—" };
  }
  if (kind === "balance") {
    const seconds = older ? [20, 25, 30, 25][week - 1] : [20, 30, 40, 30][week - 1];
    return { sets: `3 × ${seconds} s / ${side}`, rpe: "5", rest: "30 s" };
  }
  if (kind === "mobility") {
    const reps = week === 3 ? 8 : 6;
    return { sets: `2 × ${reps}`, rpe: "3–4", rest: "30 s" };
  }
  if (kind === "power") {
    const reps = older ? [6, 8, 8, 6][week - 1] : [8, 10, 8, 8][week - 1];
    return { sets: `${older ? 2 : 3} × ${reps}`, rpe: older ? "5–6" : "6–7", rest: "90 s" };
  }
  if (older) {
    const reps = [8, 8, 8, 6][week - 1];
    const sets = week === 2 || week === 3 ? 3 : 2;
    return { sets: `${sets} × ${reps}`, rpe: week === 3 ? "6" : "5–6", rest: "120 s" };
  }
  if (mid) {
    const table = [
      { sets: "3 × 8", rpe: "5–6", rest: "90 s" },
      { sets: "3 × 10", rpe: "6", rest: "90 s" },
      { sets: "4 × 8", rpe: "6–7", rest: "120 s" },
      { sets: "3 × 8", rpe: "6", rest: "90 s" },
    ];
    return table[week - 1]!;
  }
  const young = [
    { sets: "3 × 8", rpe: "6", rest: "90 s" },
    { sets: "4 × 8", rpe: "6–7", rest: "90 s" },
    { sets: "4 × 6", rpe: "7–8", rest: "120 s" },
    { sets: "3 × 6", rpe: "7", rest: "90 s" },
  ];
  return young[week - 1]!;
}

function dayKeys(day: number, selection: ProtocolSelection): string[] {
  const prefix = ENV_PREFIX[selection.env];
  // 60+ longevity follows the instructional sheets (days 1–4 figure refs).
  const longevity60 = selection.age === "60+" && selection.goal === "longevity";
  if (day === 1) {
    if (longevity60) {
      return [`${prefix}-squat`, `${prefix}-hinge`, "bridge", "calf", "abduct"];
    }
    const keys = [`${prefix}-squat`, `${prefix}-hinge`, "bridge", "calf"];
    if (selection.age === "60+") keys.unshift("sitstand");
    if (selection.gender === "female" && selection.age !== "18-39") keys.push("abduct");
    return keys;
  }
  if (day === 2) {
    if (selection.goal === "spine") return ["walk", "thoracic", "catcamel", "birddog"];
    // Sheet day 2: zone 2, calm walk, thoracic rotation, calf raise, standing abduction.
    if (longevity60) return ["zone2", "walk", "thoracic", "calf", "abduct"];
    if (selection.age === "60+") return ["zone2", "intervals-gentle", "ankle", "balance"];
    if (selection.goal === "vo2" || selection.age === "18-39") return ["zone2", "intervals", "calf", "walk"];
    return ["zone2", "walk", "thoracic", "calf"];
  }
  if (day === 3) {
    const keys = [`${prefix}-press`, `${prefix}-row`, "wallslide"];
    if (selection.gender === "male" || selection.age !== "18-39") keys.push("grip");
    keys.push(`${prefix}-carry`);
    return keys;
  }
  // Sheet day 4: cat-camel, bird-dog, dead bug, single-leg stand (side + front views).
  if (longevity60) {
    return ["catcamel", "birddog", "deadbug", "balance"];
  }
  const keys = ["catcamel", "thoracic", "birddog", "deadbug", "balance"];
  if (selection.age === "60+") keys.push("ankle", "sitstand");
  if (selection.goal === "spine" || selection.goal === "longevity") keys.push("walk");
  return keys;
}

export function isProtocolGender(value: string | null | undefined): value is ProtocolGender {
  return value === "female" || value === "male";
}
export function isProtocolAge(value: string | null | undefined): value is ProtocolAge {
  return value === "18-39" || value === "40-59" || value === "60+";
}
export function isProtocolEnvironment(value: string | null | undefined): value is ProtocolEnvironment {
  return value === "bodyweight" || value === "dumbbells" || value === "gym";
}
export function isProtocolGoal(value: string | null | undefined): value is ProtocolGoal {
  return value === "longevity" || value === "spine" || value === "vo2";
}

export function parseProtocolSelection(input: {
  gender?: string | null;
  age?: string | null;
  env?: string | null;
  goal?: string | null;
}): ProtocolSelection {
  return {
    gender: isProtocolGender(input.gender) ? input.gender : "female",
    age: isProtocolAge(input.age) ? input.age : "40-59",
    env: isProtocolEnvironment(input.env) ? input.env : "bodyweight",
    goal: isProtocolGoal(input.goal) ? input.goal : "longevity",
  };
}

export function protocolHref(locale: string, selection: Partial<ProtocolSelection> = {}): string {
  const lang = magazineLang(locale);
  const params = new URLSearchParams();
  if (selection.gender) params.set("gender", selection.gender);
  if (selection.age) params.set("age", selection.age);
  if (selection.env) params.set("env", selection.env);
  if (selection.goal) params.set("goal", selection.goal);
  const query = params.toString();
  return `/${lang}/vialongevita/protokoly${query ? `?${query}` : ""}`;
}

export function protocolPromoSelection(title: string, slug: string): ProtocolSelection | null {
  const blob = `${title} ${slug}`.toLowerCase();
  if (!/pohyb|who|cvič|cvic|exercise|strength|vo2|záda|zada|chrbát|spine|mobil|chůz|chuz|chôdz|walk|sval|sila|síla|senior|pád|pad/.test(blob)) {
    return null;
  }
  if (/pětašedes|petasest|šesťdesiat|sestdesiat|65|senior|šedesát|sedesat/.test(blob)) {
    return { gender: "female", age: "60+", env: "bodyweight", goal: "longevity" };
  }
  if (/záda|zada|chrbát|chrbat|spine|mobil|bolest zad/.test(blob)) {
    return { gender: "female", age: "40-59", env: "bodyweight", goal: "spine" };
  }
  if (/who|150|kondic|cardio|vo2|srdce|heart/.test(blob)) {
    return { gender: "male", age: "40-59", env: "bodyweight", goal: "vo2" };
  }
  return { gender: "female", age: "40-59", env: "bodyweight", goal: "longevity" };
}

export function isProtocolDayFree(week: number, day: number): boolean {
  return week === 1 && (day === 1 || day === 2);
}

export function buildProtocol(locale: string | null | undefined, selection: ProtocolSelection): BuiltProtocol {
  const lang = magazineLang(locale);
  const copy = protocolCopy(lang);
  const notes = [
    copy.notes[selection.gender],
    copy.notes[selection.age],
    copy.notes[selection.env],
    copy.notes[selection.goal],
  ];
  const weeks = ([1, 2, 3, 4] as const).map((week) => ({
    week,
    title: copy.weeks[week - 1] ?? `Week ${week}`,
    lead: copy.weekLead[week - 1] ?? "",
    days: ([1, 2, 3, 4] as const).map((day) => ({
      week,
      day,
      title: copy.days[day - 1] ?? `Day ${day}`,
      free: isProtocolDayFree(week, day),
      exercises: dayKeys(day, selection).map((id) => {
        const text = protocolExercise(lang, id);
        const prescribed = dose(week, selection.age, kindOf(id), SIDE[lang]);
        return {
          id,
          name: text.name,
          cue: text.cue,
          sets: prescribed.sets,
          rpe: prescribed.rpe,
          rest: prescribed.rest,
          diagram: diagramOf(id),
        };
      }),
    })),
  }));
  return {
    selection,
    locale: lang,
    ageTitle: copy.ageTitle[selection.age],
    notes,
    weeks,
  };
}

export function countProtocolVariants(): number {
  const genders: ProtocolGender[] = ["female", "male"];
  const ages: ProtocolAge[] = ["18-39", "40-59", "60+"];
  const envs: ProtocolEnvironment[] = ["bodyweight", "dumbbells", "gym"];
  const goals: ProtocolGoal[] = ["longevity", "spine", "vo2"];
  return genders.length * ages.length * envs.length * goals.length;
}
