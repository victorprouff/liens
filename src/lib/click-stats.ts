/**
 * Breakdowns for the Premium analytics: device type and when clicks happen.
 * Pure functions over Click rows, so they're easy to test.
 */

export type Device = "mobile" | "tablet" | "desktop";

// Pattern sources are shared with the SQL aggregates (lib/analytics-queries.ts,
// PostgreSQL ~* operator): keep them compatible with both engines.
export const BOT_PATTERN = "bot|crawler|spider|crawling|preview|facebookexternalhit|slurp";
export const TABLET_PATTERN = "iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))";
export const MOBILE_PATTERN = "Mobi|iPhone|iPod|Android|Windows Phone";

const BOT_RE = new RegExp(BOT_PATTERN, "i");
const TABLET_RE = new RegExp(TABLET_PATTERN, "i");
const MOBILE_RE = new RegExp(MOBILE_PATTERN, "i");

export function isBot(userAgent: string | null | undefined): boolean {
  return !!userAgent && BOT_RE.test(userAgent);
}

export function deviceOf(userAgent: string | null | undefined): Device {
  const ua = userAgent ?? "";
  if (TABLET_RE.test(ua)) return "tablet";
  if (MOBILE_RE.test(ua)) return "mobile";
  return "desktop";
}

export function deviceBreakdown(rows: { userAgent: string | null }[]): Record<Device, number> {
  const out: Record<Device, number> = { mobile: 0, tablet: 0, desktop: 0 };
  for (const r of rows) out[deviceOf(r.userAgent)]++;
  return out;
}

/**
 * 7 × 24 grid of click counts: [weekday 0 = Monday][hour 0–23], in the given
 * IANA time zone (the page shows the time zone it used).
 */
export function weekHourGrid(rows: { clickedAt: Date }[], timeZone: string): number[][] {
  const grid = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
  const fmt = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short", hour: "2-digit", hourCycle: "h23" });
  const DAYS: Record<string, number> = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
  for (const { clickedAt } of rows) {
    const parts = fmt.formatToParts(clickedAt);
    const day = DAYS[parts.find((p) => p.type === "weekday")?.value ?? ""];
    const hour = Number(parts.find((p) => p.type === "hour")?.value);
    if (day !== undefined && hour >= 0 && hour < 24) grid[day][hour]++;
  }
  return grid;
}

/** Escapes a CSV field (RFC 4180) and neutralises spreadsheet formulas. */
export function csvField(value: string | number | null | undefined): string {
  let s = value == null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
