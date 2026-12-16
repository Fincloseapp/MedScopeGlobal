export type MedalTier = "none" | "bronze" | "silver" | "gold" | "diamond";
export type JournalPeriod = "day" | "week" | "month";

export type BoardRow = {
  id: string;
  display_name: string;
  days_done: number;
  medal: string;
};

export type JournalExercise = {
  id: string;
  name: string;
  done: boolean;
};

export type JournalEntry = {
  date: string;
  week: number;
  day: number;
  title: string;
  exercises: JournalExercise[];
};

export type JournalDaySummary = {
  date: string;
  title: string;
  done: number;
  total: number;
  medal: MedalTier;
};

export type JournalReport = {
  period: JournalPeriod;
  start: string;
  end: string;
  done: number;
  total: number;
  medal: MedalTier;
  days: JournalDaySummary[];
};

export const JOURNAL_KEY = "vlv_protocol_journal_v1";
export const JOURNAL_NAME_KEY = "vlv_journal_name_v1";
export const JOURNAL_ID_KEY = "vlv_journal_board_id_v1";
export const JOURNAL_ANCHOR_KEY = "vlv_journal_anchor_v1";
export const JOURNAL_EVENT = "vlv-journal";
export const JOURNAL_ANCHOR_EVENT = "vlv-journal-anchor";

const MEDAL_RANK: Record<MedalTier, number> = {
  none: 0,
  bronze: 1,
  silver: 2,
  gold: 3,
  diamond: 4,
};

export function localDayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function isDayKey(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function formatDay(iso: string, locale?: string | null): string {
  if (!isDayKey(iso)) return iso;
  const [y, m, d] = iso.split("-").map(Number);
  const day = String(d || 1);
  const month = String(m || 1);
  const base = (locale ?? "cs").toLowerCase().split("-")[0];
  // Fixed digits. toLocaleDateString disagrees between Node and the browser and
  // throws React hydration #418, which drops the picker handlers.
  if (base === "en") return `${month}/${day}/${y}`;
  return `${day}. ${month}. ${y}`;
}

function parseDay(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function shiftDay(iso: string, days: number): string {
  const date = parseDay(iso);
  date.setDate(date.getDate() + days);
  return localDayKey(date);
}

export function readJournalAnchor(): string {
  if (typeof window === "undefined") return localDayKey();
  try {
    const raw = window.sessionStorage.getItem(JOURNAL_ANCHOR_KEY) ?? "";
    return isDayKey(raw) ? raw : localDayKey();
  } catch {
    return localDayKey();
  }
}

export function writeJournalAnchor(iso: string): void {
  if (!isDayKey(iso) || typeof window === "undefined") return;
  try {
    if (window.sessionStorage.getItem(JOURNAL_ANCHOR_KEY) === iso) return;
  } catch {
    /* still write below when storage is blocked */
  }
  try {
    window.sessionStorage.setItem(JOURNAL_ANCHOR_KEY, iso);
  } catch {
    return;
  }
  window.dispatchEvent(new Event(JOURNAL_ANCHOR_EVENT));
}

export function checkKey(date: string, week: number, day: number, exerciseId: string): string {
  return `${date}|${week}|${day}|${exerciseId}`;
}

export function eachDay(start: string, end: string): string[] {
  if (!isDayKey(start) || !isDayKey(end) || start > end) return [];
  const days: string[] = [];
  let cursor = start;
  for (let i = 0; i < 40 && cursor <= end; i += 1) {
    days.push(cursor);
    cursor = shiftDay(cursor, 1);
  }
  return days;
}

export function periodRange(period: JournalPeriod, anchor: string): { start: string; end: string } {
  const date = parseDay(anchor);
  if (period === "day") return { start: anchor, end: anchor };
  if (period === "week") {
    const weekday = date.getDay();
    const monday = new Date(date);
    monday.setDate(date.getDate() - (weekday === 0 ? 6 : weekday - 1));
    const start = localDayKey(monday);
    return { start, end: shiftDay(start, 6) };
  }
  const start = localDayKey(new Date(date.getFullYear(), date.getMonth(), 1));
  const end = localDayKey(new Date(date.getFullYear(), date.getMonth() + 1, 0));
  return { start, end };
}

export function medalFor(done: number, total: number): MedalTier {
  if (total <= 0 || done <= 0) return "none";
  const ratio = done / total;
  if (ratio >= 1) return "diamond";
  if (ratio >= 0.75) return "gold";
  if (ratio >= 0.5) return "silver";
  return "bronze";
}

export function bestMedal(tiers: MedalTier[]): MedalTier {
  return tiers.reduce<MedalTier>((best, tier) => (MEDAL_RANK[tier] > MEDAL_RANK[best] ? tier : best), "none");
}

export function isJournalEntry(value: unknown): value is JournalEntry {
  if (!value || typeof value !== "object") return false;
  const row = value as JournalEntry;
  return (
    isDayKey(row.date) &&
    Number.isInteger(row.week) &&
    Number.isInteger(row.day) &&
    typeof row.title === "string" &&
    Array.isArray(row.exercises) &&
    row.exercises.every(
      (item) => item && typeof item.id === "string" && typeof item.name === "string" && typeof item.done === "boolean"
    )
  );
}

export function readJournal(): JournalEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(JOURNAL_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isJournalEntry).slice(0, 400);
  } catch {
    return [];
  }
}

export function writeJournal(entries: JournalEntry[]): void {
  window.localStorage.setItem(JOURNAL_KEY, JSON.stringify(entries.slice(0, 400)));
  window.dispatchEvent(new Event(JOURNAL_EVENT));
}

export function upsertJournalEntry(entry: JournalEntry): JournalEntry[] {
  const rest = readJournal().filter((item) => !(item.date === entry.date && item.week === entry.week && item.day === entry.day));
  const next = [entry, ...rest].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.day - b.day));
  writeJournal(next);
  return next;
}

export function buildReport(entries: JournalEntry[], period: JournalPeriod, anchor: string): JournalReport {
  const { start, end } = periodRange(period, anchor);
  const inRange = entries.filter((entry) => entry.date >= start && entry.date <= end);
  const grouped = new Map<string, JournalEntry[]>();
  for (const entry of inRange) {
    const list = grouped.get(entry.date) ?? [];
    list.push(entry);
    grouped.set(entry.date, list);
  }
  const days = [...grouped.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([date, group]) => {
      const exercises = group.flatMap((entry) => entry.exercises);
      const done = exercises.filter((item) => item.done).length;
      return {
        date,
        title: group.map((entry) => entry.title).join(" · "),
        done,
        total: exercises.length,
        medal: medalFor(done, exercises.length),
      };
    });
  const done = days.reduce((sum, day) => sum + day.done, 0);
  const total = days.reduce((sum, day) => sum + day.total, 0);
  return { period, start, end, done, total, medal: medalFor(done, total), days };
}

export function daysWithProgress(entries: JournalEntry[]): number {
  const dates = new Set<string>();
  for (const entry of entries) {
    if (entry.exercises.some((item) => item.done)) dates.add(entry.date);
  }
  return dates.size;
}

/** Consecutive days with at least one done exercise, ending today (or yesterday if today is empty). */
export function journalStreak(entries: JournalEntry[], today = localDayKey()): number {
  const dates = new Set<string>();
  for (const entry of entries) {
    if (entry.exercises.some((item) => item.done)) dates.add(entry.date);
  }
  const [y, m, d] = today.split("-").map(Number);
  const cursor = new Date(y, (m || 1) - 1, d || 1);
  if (!dates.has(today)) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  for (let i = 0; i < 60; i += 1) {
    const key = localDayKey(cursor);
    if (!dates.has(key)) break;
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function boardId(): string {
  const existing = window.localStorage.getItem(JOURNAL_ID_KEY);
  if (existing && /^[a-zA-Z0-9-]{16,40}$/.test(existing)) return existing;
  const created = crypto.randomUUID();
  window.localStorage.setItem(JOURNAL_ID_KEY, created);
  return created;
}

export function readJournalName(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(JOURNAL_NAME_KEY)?.slice(0, 24) ?? "";
}

export function writeJournalName(name: string): void {
  window.localStorage.setItem(JOURNAL_NAME_KEY, name.slice(0, 24));
}
