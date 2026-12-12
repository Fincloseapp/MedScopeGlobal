const TIME_ZONE = "Europe/Prague";

const SLOT_HOURS = [14, 19, 1] as const;

export type PublishSlot = {
  date: string;
  time: string;
  publishAt: string;
  timezone: typeof TIME_ZONE;
};

export function isCivilDay(isoDay: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDay)) return false;
  return addCivilDays(isoDay, 0) === isoDay;
}

export function addCivilDays(isoDay: string, days: number): string {
  const [year, month, day] = isoDay.split("-").map(Number);
  const utc = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, (day ?? 1) + days));
  return utc.toISOString().slice(0, 10);
}

export function timeZoneOffsetMs(instant: Date, timeZone = TIME_ZONE): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);
  const bag: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") bag[part.type] = part.value;
  }
  let hour = Number(bag.hour);
  if (hour === 24) hour = 0;
  const asUtc = Date.UTC(
    Number(bag.year),
    Number(bag.month) - 1,
    Number(bag.day),
    hour,
    Number(bag.minute),
    Number(bag.second),
  );
  return asUtc - instant.getTime();
}

export function pragueLocalToUtc(day: string, hour: number, minute = 0): Date {
  const [year, month, date] = day.split("-").map(Number);
  const guess = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, date ?? 1, hour, minute, 0));
  const first = timeZoneOffsetMs(guess);
  let utc = new Date(guess.getTime() - first);
  const second = timeZoneOffsetMs(utc);
  if (second !== first) utc = new Date(guess.getTime() - second);
  return utc;
}

export function formatOffset(offsetMs: number): string {
  const sign = offsetMs >= 0 ? "+" : "-";
  const abs = Math.abs(offsetMs);
  const hours = Math.floor(abs / 3_600_000);
  const minutes = Math.floor((abs % 3_600_000) / 60_000);
  return `${sign}${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function formatPragueIso(day: string, hour: number, minute = 0): string {
  const utc = pragueLocalToUtc(day, hour, minute);
  const offset = formatOffset(timeZoneOffsetMs(utc));
  return `${day}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00${offset}`;
}

export function publishSlot(startDay: string, index: number): PublishSlot {
  if (!isCivilDay(startDay)) throw new Error(`Schedule day must be a real YYYY-MM-DD (got ${startDay})`);
  const cycle = Math.floor(index / SLOT_HOURS.length);
  const hour = SLOT_HOURS[index % SLOT_HOURS.length] ?? 14;
  const date = addCivilDays(startDay, cycle + (hour === 1 ? 1 : 0));
  const time = `${String(hour).padStart(2, "0")}:00`;
  return {
    date,
    time,
    publishAt: formatPragueIso(date, hour, 0),
    timezone: TIME_ZONE,
  };
}
