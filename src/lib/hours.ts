export interface TimeSlot {
  open: string;
  close: string;
}

export interface DayHours {
  day: string;
  closed: boolean;
  slots: TimeSlot[];
}

export const DAY_LABELS = [
  "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche",
];
export const DAY_SHORT = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

export const DEFAULT_HOURS: DayHours[] = DAY_SHORT.map((day, i) => ({
  day,
  closed: i >= 5,
  slots: [{ open: "09:00", close: "18:00" }],
}));

export function parseHoursData(metadata: unknown): DayHours[] {
  try {
    const m = metadata as { hours?: unknown[] };
    if (!Array.isArray(m?.hours) || m.hours.length !== 7) return DEFAULT_HOURS;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return m.hours.map((d: any, i) => ({
      day: d.day ?? DAY_SHORT[i],
      closed: d.closed ?? false,
      // Backward compat: old format used open/close strings instead of slots[]
      slots: Array.isArray(d.slots) && d.slots.length > 0
        ? d.slots
        : [{ open: d.open ?? "09:00", close: d.close ?? "18:00" }],
    }));
  } catch {}
  return DEFAULT_HOURS;
}

/** Time zone used when a block has none (blocks created before it existed). */
export const DEFAULT_HOURS_TIMEZONE = "Europe/Paris";

export interface Closure {
  /** First closed day, YYYY-MM-DD. */
  from: string;
  /** Last closed day, YYYY-MM-DD (inclusive). */
  to: string;
  label: string;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function parseHoursTimezone(metadata: unknown): string {
  const tz = (metadata as { timezone?: unknown } | null)?.timezone;
  if (typeof tz === "string" && tz) {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: tz });
      return tz;
    } catch {}
  }
  return DEFAULT_HOURS_TIMEZONE;
}

export function parseClosures(metadata: unknown): Closure[] {
  const raw = (metadata as { closures?: unknown } | null)?.closures;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((c): c is Closure =>
      !!c && typeof c === "object" &&
      DATE_RE.test((c as Closure).from) && DATE_RE.test((c as Closure).to) &&
      (c as Closure).from <= (c as Closure).to)
    .map((c) => ({ from: c.from, to: c.to, label: typeof c.label === "string" ? c.label.slice(0, 80) : "" }))
    .slice(0, 10);
}

/** Current weekday (0 = Monday), time (HH:MM) and date (YYYY-MM-DD) in a time zone. */
export function nowIn(timeZone: string, now = new Date()): { day: number; time: string; date: string } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const DAYS: Record<string, number> = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
  return {
    day: DAYS[get("weekday")] ?? 0,
    time: `${get("hour")}:${get("minute")}`,
    date: `${get("year")}-${get("month")}-${get("day")}`,
  };
}

/** Today's weekday (0 = Monday) in the block's time zone. */
export function todayIndex(timeZone = DEFAULT_HOURS_TIMEZONE): number {
  return nowIn(timeZone).day;
}

/** A slot whose closing time is not after its opening time ends the next day (e.g. 19:00–01:00). */
export function isOvernight(slot: TimeSlot): boolean {
  return slot.close <= slot.open;
}

/**
 * Open right now, in the business's own time zone (not the visitor's):
 * a tourist abroad sees the real status. Handles slots past midnight.
 */
export function isOpenNow(hours: DayHours[], timeZone = DEFAULT_HOURS_TIMEZONE, now = new Date()): boolean {
  const { day, time } = nowIn(timeZone, now);
  const today = hours[day];
  if (today && !today.closed && today.slots.some((s) =>
    isOvernight(s) ? time >= s.open : time >= s.open && time < s.close)) return true;
  // Still inside yesterday's overnight slot?
  const yesterday = hours[(day + 6) % 7];
  return !!yesterday && !yesterday.closed && yesterday.slots.some((s) => isOvernight(s) && time < s.close);
}

/** The exceptional closure covering a date, if any. */
export function closureOn(closures: Closure[], date: string): Closure | null {
  return closures.find((c) => c.from <= date && date <= c.to) ?? null;
}

/** Closures still to come (or under way), soonest first, within `days` days. */
export function upcomingClosures(closures: Closure[], today: string, days = 60): Closure[] {
  const limit = new Date(`${today}T00:00:00Z`);
  limit.setUTCDate(limit.getUTCDate() + days);
  const max = limit.toISOString().slice(0, 10);
  return closures.filter((c) => c.to >= today && c.from <= max).sort((a, b) => a.from.localeCompare(b.from));
}

export function formatSlots(day: DayHours): string {
  if (day.closed) return "—";
  return day.slots.map((s) => `${s.open}–${s.close}`).join(" / ");
}
