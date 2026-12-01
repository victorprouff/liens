/** Time-zone helpers shared by the sync connectors (no dependency, Intl only). */

export interface LocalDateTime {
  /** YYYY-MM-DD */
  date: string;
  /** HH:MM */
  time: string;
}

const pad = (n: number) => String(n).padStart(2, "0");

export function isValidTimeZone(tz: string | undefined | null): tz is string {
  if (!tz) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Wall-clock date and time of an instant in a time zone. */
export function instantToLocal(instant: Date, timeZone: string): LocalDateTime {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(instant);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
}

/** Offset (ms) of a time zone at an instant: local wall time minus UTC. */
function offsetAt(instant: number, timeZone: string): number {
  const l = instantToLocal(new Date(instant), timeZone);
  const [y, m, d] = l.date.split("-").map(Number);
  const [h, mi] = l.time.split(":").map(Number);
  const asUtc = Date.UTC(y, m - 1, d, h, mi);
  return asUtc - Math.floor(instant / 60_000) * 60_000;
}

/** Instant of a wall-clock time in a time zone (DST-aware). */
export function localToInstant(y: number, m: number, d: number, h: number, mi: number, timeZone: string): Date {
  const guess = Date.UTC(y, m - 1, d, h, mi);
  let t = guess - offsetAt(guess, timeZone);
  t = guess - offsetAt(t, timeZone);
  return new Date(t);
}

/** Adds days to a YYYY-MM-DD date. */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function ymd(y: number, m: number, d: number): string {
  return `${y}-${pad(m)}-${pad(d)}`;
}

export function hm(h: number, m: number): string {
  return `${pad(h)}:${pad(m)}`;
}
