import { db } from "@/lib/db";
import { BOT_PATTERN, MOBILE_PATTERN, TABLET_PATTERN, type Device } from "@/lib/click-stats";

/**
 * Aggregates for the Stats page, computed by PostgreSQL. The page used to
 * load every click and visit of the period (up to 12 months, with the full
 * user agent of each click) and count them in JavaScript; these queries
 * return a few hundred rows at most whatever the traffic.
 *
 * Bucket keys are UTC: "YYYY-MM-DD" (daily) or "YYYY-MM-DDTHH" (hourly),
 * the same keys the page builds for its charts.
 */

export type Granularity = "day" | "hour";

const KEY_FORMAT: Record<Granularity, string> = { day: "YYYY-MM-DD", hour: 'YYYY-MM-DD"T"HH24' };

export interface ClickBucket { key: string; linkId: string; count: number }
export interface Bucket { key: string; count: number }

/** Clicks per time bucket and per link since `since`. */
export async function clickBuckets(userId: string, since: Date, unit: Granularity): Promise<ClickBucket[]> {
  const rows = await db.$queryRawUnsafe<{ key: string; linkId: string; count: bigint }[]>(
    `SELECT to_char(date_trunc('${unit}', "clickedAt"), '${KEY_FORMAT[unit]}') AS key, "linkId", count(*) AS count
       FROM "Click" WHERE "userId" = $1 AND "clickedAt" >= $2
      GROUP BY 1, 2`,
    userId, since,
  );
  return rows.map((r) => ({ key: r.key, linkId: r.linkId, count: Number(r.count) }));
}

/** Visits per time bucket since `since`. */
export async function viewBuckets(userId: string, since: Date, unit: Granularity): Promise<Bucket[]> {
  const rows = await db.$queryRawUnsafe<{ key: string; count: bigint }[]>(
    `SELECT to_char(date_trunc('${unit}', "viewedAt"), '${KEY_FORMAT[unit]}') AS key, count(*) AS count
       FROM "PageView" WHERE "userId" = $1 AND "viewedAt" >= $2
      GROUP BY 1`,
    userId, since,
  );
  return rows.map((r) => ({ key: r.key, count: Number(r.count) }));
}

/** Visits per source (and per referring site for "other") since a date. */
export async function viewSources(userId: string, since: Date) {
  const rows = await db.pageView.groupBy({
    by: ["source", "refererHost"],
    where: { userId, viewedAt: { gte: since } },
    _count: { _all: true },
  });
  return rows.map((r) => ({ source: r.source, refererHost: r.refererHost, count: r._count._all }));
}

/** Visits per country (ISO code) since a date; visits without a country are left out. */
export async function viewCountries(userId: string, since: Date): Promise<{ country: string; count: number }[]> {
  const rows = await db.pageView.groupBy({
    by: ["country"],
    where: { userId, viewedAt: { gte: since }, country: { not: null } },
    _count: { _all: true },
  });
  return rows
    .map((r) => ({ country: r.country as string, count: r._count._all }))
    .sort((a, b) => b.count - a.count);
}

/** Human clicks (bots excluded) per device type since a date. */
export async function clickDevices(userId: string, since: Date): Promise<Record<Device, number>> {
  const rows = await db.$queryRaw<{ device: Device; count: bigint }[]>`
    SELECT CASE
             WHEN coalesce("userAgent", '') ~* ${TABLET_PATTERN} THEN 'tablet'
             WHEN coalesce("userAgent", '') ~* ${MOBILE_PATTERN} THEN 'mobile'
             ELSE 'desktop'
           END AS device, count(*) AS count
      FROM "Click"
     WHERE "userId" = ${userId} AND "clickedAt" >= ${since}
       AND NOT (coalesce("userAgent", '') ~* ${BOT_PATTERN})
     GROUP BY 1`;
  const out: Record<Device, number> = { mobile: 0, tablet: 0, desktop: 0 };
  for (const r of rows) out[r.device] = Number(r.count);
  return out;
}

/**
 * 7 × 24 grid of human clicks: [weekday 0 = Monday][hour 0–23] in the given
 * IANA time zone (clickedAt is stored as UTC).
 */
export async function clickWeekHourGrid(userId: string, since: Date, timeZone: string): Promise<number[][]> {
  const rows = await db.$queryRaw<{ dow: number; hour: number; count: bigint }[]>`
    SELECT extract(isodow FROM ("clickedAt" AT TIME ZONE 'UTC') AT TIME ZONE ${timeZone})::int AS dow,
           extract(hour FROM ("clickedAt" AT TIME ZONE 'UTC') AT TIME ZONE ${timeZone})::int AS hour,
           count(*) AS count
      FROM "Click"
     WHERE "userId" = ${userId} AND "clickedAt" >= ${since}
       AND NOT (coalesce("userAgent", '') ~* ${BOT_PATTERN})
     GROUP BY 1, 2`;
  const grid = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
  for (const r of rows) {
    if (r.dow >= 1 && r.dow <= 7 && r.hour >= 0 && r.hour < 24) grid[r.dow - 1][r.hour] = Number(r.count);
  }
  return grid;
}

export interface WindowCounts { last30: number; last7: number; prev7: number; sinceTracking: number }

/**
 * Exact counts over the fixed windows of the summary cards (last 30 days,
 * last 7 days, the 7 days before, and since `trackingStart`), in one query.
 */
export async function windowCounts(table: "Click" | "PageView", userId: string, now: number, trackingStart: Date): Promise<WindowCounts> {
  const col = table === "Click" ? `"clickedAt"` : `"viewedAt"`;
  const d30 = new Date(now - 30 * 86_400_000);
  const d7 = new Date(now - 7 * 86_400_000);
  const d14 = new Date(now - 14 * 86_400_000);
  const [r] = await db.$queryRawUnsafe<{ last30: bigint; last7: bigint; prev7: bigint; since: bigint }[]>(
    `SELECT count(*) AS last30,
            count(*) FILTER (WHERE ${col} >= $3) AS last7,
            count(*) FILTER (WHERE ${col} >= $4 AND ${col} < $3) AS prev7,
            count(*) FILTER (WHERE ${col} >= $5) AS since
       FROM "${table}" WHERE "userId" = $1 AND ${col} >= $2`,
    userId, d30, d7, d14, trackingStart,
  );
  return { last30: Number(r.last30), last7: Number(r.last7), prev7: Number(r.prev7), sinceTracking: Number(r.since) };
}
