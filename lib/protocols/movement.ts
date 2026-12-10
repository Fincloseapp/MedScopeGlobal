import type { MediFlowDashboard, MediFlowNote } from "@/lib/mediflow/types";

export const MOVEMENT_GOAL_TITLE = "Pohyb 30 min";
export const MOVEMENT_DATES_KEY = "mediflow_movement_dates_v1";

export function movementDayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function movementStreakFromDates(dates: Iterable<string>, today = movementDayKey()): number {
  const set = new Set(dates);
  const [y, m, d] = today.split("-").map(Number);
  const cursor = new Date(y, (m || 1) - 1, d || 1);
  if (!set.has(today)) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  for (let i = 0; i < 14; i += 1) {
    const key = movementDayKey(cursor);
    if (!set.has(key)) break;
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function movementDatesFromNotes(notes: MediFlowNote[]): string[] {
  return notes
    .filter((note) => note.title === MOVEMENT_GOAL_TITLE || note.tags?.includes("pohyb"))
    .map((note) => {
      // Prefer move-YYYY-MM-DD ids — createdAt is UTC and can drift near TZ edges.
      const fromId = typeof note.id === "string" && note.id.startsWith("move-") ? note.id.slice(5) : "";
      if (/^\d{4}-\d{2}-\d{2}$/.test(fromId)) return fromId;
      return note.createdAt.slice(0, 10);
    });
}

export function applyMovementLog(
  dash: MediFlowDashboard,
  day = movementDayKey()
): { dash: MediFlowDashboard; streak: number; already: boolean } {
  const dates = new Set(movementDatesFromNotes(dash.notes));
  const already = dates.has(day);
  if (!already) {
    const [y, m, d] = day.split("-").map(Number);
    const stamped = new Date(y, (m || 1) - 1, d || 1, 12, 0, 0).toISOString();
    const note: MediFlowNote = {
      id: `move-${day}`,
      title: MOVEMENT_GOAL_TITLE,
      body: "Pohyb z ViaLongeVita Flow je zapsaný.",
      createdAt: stamped,
      updatedAt: stamped,
      tags: ["pohyb"],
    };
    dash = { ...dash, notes: [note, ...dash.notes] };
    dates.add(day);
  }
  const streak = movementStreakFromDates(dates, movementDayKey());
  return {
    dash: { ...dash, streakDays: Math.max(dash.streakDays, streak) },
    streak,
    already,
  };
}
