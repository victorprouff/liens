import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import Link from "next/link";
import { Fragment } from "react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { AnalyticsLinkTable } from "@/components/dashboard/AnalyticsLinkTable";
import { getPremiumStatus } from "@/lib/premium";
import type { Device } from "@/lib/click-stats";
import { clickBuckets, clickDevices, clickWeekHourGrid, viewBuckets, viewCountries, viewSources, windowCounts } from "@/lib/analytics-queries";
import type { VisitSource } from "@/lib/visit-source";
import { headers } from "next/headers";
import { clientIp, MAX_EXCLUDED_IPS } from "@/lib/excluded-ips";
import { ExcludedIpsSection } from "./_components/ExcludedIpsSection";

/** Time zone of the "when do visitors click" grid. */
const ANALYTICS_TZ = process.env.ANALYTICS_TIMEZONE || "Europe/Paris";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("analytics") };
}

type Period = "24h" | "3d" | "7d" | "30d" | "90d" | "365d";
const VALID_PERIODS: Period[] = ["24h", "3d", "7d", "30d", "90d", "365d"];
/** Longer history is a Premium feature. */
const PREMIUM_PERIODS = new Set<Period>(["90d", "365d"]);
const PERIOD_DAYS: Record<Period, number> = { "24h": 1, "3d": 3, "7d": 7, "30d": 30, "90d": 90, "365d": 365 };

interface Props {
  searchParams: Promise<{ period?: string; links?: string }>;
}

export default async function AnalyticsPage({ searchParams }: Props) {
  const session = await auth();
  if (!session) redirect("/login");

  const sp = await searchParams;
  const locale = await getLocale();
  const isPremium = await getPremiumStatus(session.user.id);
  const requested = (VALID_PERIODS.includes(sp.period as Period) ? sp.period : "30d") as Period;
  const period: Period = PREMIUM_PERIODS.has(requested) && !isPremium ? "30d" : requested;
  const days = PERIOD_DAYS[period];
  const hourly = period === "24h" || period === "3d";
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();

  const thirtyDaysAgo = new Date(now - 30 * 86_400_000);
  const windowStart = new Date(now - Math.max(30, days) * 86_400_000);

  const periodStart = new Date(now - days * 86_400_000);
  const userId = session.user.id;

  // Everything is aggregated by PostgreSQL (see lib/analytics-queries.ts).
  const [{ excludedIps }, currentIp] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: userId }, select: { excludedIps: true } }),
    headers().then(clientIp),
  ]);

  const [links, dailyClicks, hourlyClicks, allTimeTotal, dailyViews, hourlyViews, firstView, t, sourceRows, devices, grid, countryRows] = await Promise.all([
    db.link.findMany({
      where: { userId, type: { in: ["link", "booking", "contact", "events", "review", "payment"] } },
      orderBy: { position: "asc" },
      include: { _count: { select: { clicks: true } } },
    }),
    clickBuckets(userId, windowStart, "day"),
    hourly ? clickBuckets(userId, periodStart, "hour") : Promise.resolve([]),
    db.click.count({ where: { userId } }),
    viewBuckets(userId, windowStart, "day"),
    hourly ? viewBuckets(userId, periodStart, "hour") : Promise.resolve([]),
    db.pageView.findFirst({
      where: { userId },
      orderBy: { viewedAt: "asc" },
      select: { viewedAt: true },
    }),
    getTranslations("analytics"),
    isPremium ? viewSources(userId, periodStart) : Promise.resolve([]),
    isPremium ? clickDevices(userId, periodStart) : Promise.resolve({ mobile: 0, tablet: 0, desktop: 0 } as Record<Device, number>),
    isPremium ? clickWeekHourGrid(userId, periodStart, ANALYTICS_TZ) : Promise.resolve(Array.from({ length: 7 }, () => new Array<number>(24).fill(0))),
    isPremium ? viewCountries(userId, periodStart) : Promise.resolve([]),
  ]);

  // Validate selectedIds against real link IDs
  const validLinkIds = new Set(links.map((l) => l.id));
  const selectedIds = (sp.links ?? "")
    .split(",")
    .filter((id) => id && validLinkIds.has(id));

  const dayKey = (d: Date) => d.toISOString().slice(0, 10);

  // Visits are counted since this feature shipped: compare them with the
  // clicks of the same period only, or the click rate would be inflated.
  const trackingStart = firstView && firstView.viewedAt > thirtyDaysAgo ? firstView.viewedAt : thirtyDaysAgo;
  const trackingSince = firstView && firstView.viewedAt > thirtyDaysAgo ? firstView.viewedAt : null;
  const [clickWin, viewWin] = await Promise.all([
    windowCounts("Click", userId, now, trackingStart),
    windowCounts("PageView", userId, now, trackingStart),
  ]);

  // ── Stats (fixed windows) ────────────────────────────────────────
  const last30 = clickWin.last30;
  const trendPct = clickWin.prev7 === 0 ? null : Math.round(((clickWin.last7 - clickWin.prev7) / clickWin.prev7) * 100);

  // ── Visits ───────────────────────────────────────────────────────
  const views30 = viewWin.last30;
  const viewsTrendPct = viewWin.prev7 === 0 ? null : Math.round(((viewWin.last7 - viewWin.prev7) / viewWin.prev7) * 100);
  const clickRate = views30 > 0 ? Math.min(100, Math.round((clickWin.sinceTracking / views30) * 100)) : null;

  // ── Period buckets ───────────────────────────────────────────────
  const periodClickBuckets = hourly ? hourlyClicks : dailyClicks.filter((r) => r.key >= dayKey(periodStart));
  const periodViewBuckets = hourly ? hourlyViews : dailyViews.filter((r) => r.key >= dayKey(periodStart));
  const periodClickCount = periodClickBuckets.reduce((n, r) => n + r.count, 0);
  const periodViewCount = periodViewBuckets.reduce((n, r) => n + r.count, 0);

  // ── Premium: where visits come from ──────────────────────────────
  const sourceCounts = new Map<VisitSource, number>();
  const otherHosts = new Map<string, number>();
  for (const v of sourceRows) {
    sourceCounts.set(v.source as VisitSource, (sourceCounts.get(v.source as VisitSource) ?? 0) + v.count);
    if (v.source === "other" && v.refererHost) otherHosts.set(v.refererHost, (otherHosts.get(v.refererHost) ?? 0) + v.count);
  }
  const sources = [...sourceCounts.entries()].sort((a, b) => b[1] - a[1]);
  const topOtherHosts = [...otherHosts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);

  // ── Premium: visitors' countries (from the IP, which is not stored) ──
  const countryTotal = countryRows.reduce((n, r) => n + r.count, 0);
  const countryNames = new Intl.DisplayNames([locale], { type: "region" });
  const countryName = (code: string) => {
    try {
      return countryNames.of(code) ?? code;
    } catch {
      return code;
    }
  };
  const flag = (code: string) => String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
  const topCountries = countryRows.slice(0, 8);
  const otherCountriesCount = countryRows.slice(8).reduce((n, r) => n + r.count, 0);

  // ── Premium breakdowns (bots excluded) ───────────────────────────
  const humanClickCount = devices.mobile + devices.tablet + devices.desktop;
  const gridMax = Math.max(...grid.flat(), 1);
  let peak: { day: number; hour: number; count: number } | null = null;
  for (let day = 0; day < 7; day++) {
    for (let hour = 0; hour < 24; hour++) {
      const count = grid[day][hour];
      if (count > 0 && (!peak || count > peak.count)) peak = { day, hour, count };
    }
  }
  const weekdays = t("weekdays").split(",");
  const weekdaysLong = t("weekdaysLong").split(",");

  function buildChartData(rows: { key: string; count: number }[]) {
    const byBucket: Record<string, number> = {};
    for (const r of rows) byBucket[r.key] = (byBucket[r.key] ?? 0) + r.count;
    const totalBuckets = hourly ? days * 24 : days;
    const data: { tooltip: string; clicks: number }[] = [];
    for (let i = totalBuckets - 1; i >= 0; i--) {
      if (hourly) {
        const ts = new Date(Math.floor((now - i * 3_600_000) / 3_600_000) * 3_600_000);
        const key = ts.toISOString().slice(0, 13);
        const mmdd = ts.toISOString().slice(5, 10).replace("-", "/");
        const hh = ts.toISOString().slice(11, 13) + "h";
        data.push({ tooltip: `${mmdd} ${hh}`, clicks: byBucket[key] ?? 0 });
      } else {
        const ts = new Date(now - i * 86_400_000);
        const key = ts.toISOString().split("T")[0];
        data.push({ tooltip: key.slice(5).replace("-", "/"), clicks: byBucket[key] ?? 0 });
      }
    }
    return data;
  }

  const chartData = buildChartData(periodClickBuckets);
  const viewsChartData = buildChartData(periodViewBuckets);
  const chartMax = Math.max(...chartData.map((d) => d.clicks), ...viewsChartData.map((d) => d.clicks), 1);

  // ── Per-link filtered chart ──────────────────────────────────────
  const selectedBuckets = selectedIds.length > 0 ? periodClickBuckets.filter((r) => selectedIds.includes(r.linkId)) : [];
  const selectedClickCount = selectedBuckets.reduce((n, r) => n + r.count, 0);
  const selectedChartData = selectedIds.length > 0 ? buildChartData(selectedBuckets) : [];
  const selectedChartMax = Math.max(...selectedChartData.map((d) => d.clicks), 1);
  const selectedLinksInfo = links.filter((l) => selectedIds.includes(l.id));

  const sortedLinks = [...links].sort((a, b) => b._count.clicks - a._count.clicks);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t("pageTitle")}</h1>

      {/* ── Stats ─────────────────────────────────────────────────── */}
      <div className="space-y-2">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <StatCard label={t("visits30")} value={views30} trend={viewsTrendPct} trendLabel={t} />
          <StatCard label={t("clicks30")} value={last30} trend={trendPct} trendLabel={t} />
          <StatCard label={t("clickRate")} value={clickRate === null ? "—" : `${clickRate} %`} hint={t("clickRateHint")} />
          <StatCard label={t("totalClicks")} value={allTimeTotal} />
        </div>
        {trackingSince && (
          <p className="text-xs text-gray-400 dark:text-gray-500">
            {t("visitsSince", { date: trackingSince.toLocaleDateString(locale, { day: "numeric", month: "long" }) })}
          </p>
        )}
      </div>

      {/* ── Global chart ──────────────────────────────────────────── */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h2 className="text-sm font-medium text-gray-700 dark:text-gray-300">{t("chartTitle")}</h2>
          <div className="flex gap-1 bg-gray-100 dark:bg-gray-800 rounded-lg p-1">
            {VALID_PERIODS.map((p) => {
              const locked = PREMIUM_PERIODS.has(p) && !isPremium;
              return (
                <Link
                  key={p}
                  href={locked ? "/premium" : `?period=${p}${selectedIds.length > 0 ? `&links=${selectedIds.join(",")}` : ""}`}
                  title={locked ? t("premiumPeriodLocked") : undefined}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                    period === p
                      ? "bg-white dark:bg-gray-700 shadow text-gray-900 dark:text-gray-100"
                      : locked
                        ? "text-gray-300 dark:text-gray-600 hover:text-amber-600"
                        : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                  }`}
                >
                  {t(`period${p}` as "period24h")}{locked && " 🔒"}
                </Link>
              );
            })}
          </div>
        </div>

        {periodClickCount === 0 && periodViewCount === 0 ? (
          <p className="text-sm text-gray-400 dark:text-gray-600 py-8 text-center">{t("noData")}</p>
        ) : (
          <>
            <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400">
              <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-gray-300 dark:bg-gray-600" />{t("legendVisits")}</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-gray-800 dark:bg-gray-200" />{t("legendClicks")}</span>
            </div>
            <div className="flex items-end gap-px h-28">
              {chartData.map((d, i) => {
                const views = viewsChartData[i]?.clicks ?? 0;
                return (
                  <div
                    key={i}
                    title={`${d.tooltip} — ${t("tooltipVisits", { count: views })} · ${t("tooltipClicks", { count: d.clicks })}`}
                    className="relative flex-1 h-full flex items-end"
                  >
                    <div
                      className={`absolute inset-x-0 bottom-0 rounded-t-sm ${views === 0 ? "bg-gray-100 dark:bg-gray-800" : "bg-gray-300 dark:bg-gray-600"}`}
                      style={{ height: views === 0 ? "3px" : `${Math.max((views / chartMax) * 100, 4)}%` }}
                    />
                    {d.clicks > 0 && (
                      <div
                        className="absolute inset-x-0 bottom-0 rounded-t-sm bg-gray-800 dark:bg-gray-200"
                        style={{ height: `${Math.max((d.clicks / chartMax) * 100, 4)}%` }}
                      />
                    )}
                  </div>
                );
              })}
            </div>
            <div className="flex justify-between text-[10px] text-gray-400 dark:text-gray-600 tabular-nums">
              <span>{chartData[0]?.tooltip}</span>
              <span>{chartData[chartData.length - 1]?.tooltip}</span>
            </div>
          </>
        )}
      </div>

      {/* ── Per-link chart (visible only when selection active) ───── */}
      {selectedIds.length > 0 && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-indigo-100 dark:border-indigo-900 p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-medium text-gray-700 dark:text-gray-300">{t("selectedChartTitle")}</h2>
              <p className="text-xs text-gray-400 dark:text-gray-600 mt-0.5 leading-relaxed">
                {selectedLinksInfo.map((l) => l.title).join(" · ")}
              </p>
            </div>
          </div>

          {selectedClickCount === 0 ? (
            <p className="text-sm text-gray-400 dark:text-gray-600 py-8 text-center">{t("noData")}</p>
          ) : (
            <>
              <div className="flex items-end gap-px h-28">
                {selectedChartData.map((d, i) => (
                  <div
                    key={i}
                    title={`${d.tooltip} — ${d.clicks}`}
                    className={`flex-1 rounded-t-sm transition-colors ${
                      d.clicks === 0 ? "bg-indigo-100 dark:bg-indigo-950" : "bg-indigo-500 hover:bg-indigo-400"
                    }`}
                    style={{
                      height: d.clicks === 0 ? "3px" : `${Math.max((d.clicks / selectedChartMax) * 100, 4)}%`,
                    }}
                  />
                ))}
              </div>
              <div className="flex justify-between text-[10px] text-gray-400 dark:text-gray-600 tabular-nums">
                <span>{selectedChartData[0]?.tooltip}</span>
                <span>{selectedChartData[selectedChartData.length - 1]?.tooltip}</span>
              </div>
            </>
          )}
        </div>
      )}

      {/* ── Premium: devices, when visitors click, CSV export ─────── */}
      {isPremium ? (
        <>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 space-y-4">
          <h2 className="text-sm font-medium text-gray-700 dark:text-gray-300">{t("sourcesTitle")}</h2>
          {sources.length === 0 ? (
            <p className="text-sm text-gray-400 dark:text-gray-600">{t("noVisits")}</p>
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              <ul className="space-y-3">
                {sources.map(([source, count]) => {
                  const pct = Math.round((count / periodViewCount) * 100);
                  return (
                    <li key={source}>
                      <div className="flex justify-between text-xs text-gray-600 dark:text-gray-400">
                        <span className={source === "qr" ? "font-semibold text-gray-900 dark:text-gray-100" : ""}>
                          {t(`source_${source}` as "source_qr")}
                        </span>
                        <span className="tabular-nums">{pct} % · {count}</span>
                      </div>
                      <div className="mt-1 h-2 rounded-full bg-gray-100 dark:bg-gray-800">
                        <div className={`h-2 rounded-full ${source === "qr" ? "bg-indigo-500" : "bg-gray-800 dark:bg-gray-200"}`} style={{ width: `${pct}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
              <div className="space-y-3 text-xs text-gray-500 dark:text-gray-400">
                <p>{t("sourcesHint")}</p>
                {topOtherHosts.length > 0 && (
                  <div>
                    <p className="font-medium text-gray-700 dark:text-gray-300 mb-1">{t("otherSites")}</p>
                    <ul className="space-y-1">
                      {topOtherHosts.map(([host, count]) => (
                        <li key={host} className="flex justify-between gap-2">
                          <span className="truncate">{host}</span>
                          <span className="tabular-nums">{count}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 space-y-4">
          <h2 className="text-sm font-medium text-gray-700 dark:text-gray-300">{t("countriesTitle")}</h2>
          {countryTotal === 0 ? (
            <p className="text-sm text-gray-400 dark:text-gray-600">{t("noVisits")}</p>
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              <ul className="space-y-3">
                {topCountries.map(({ country, count }) => {
                  const pct = Math.round((count / countryTotal) * 100);
                  return (
                    <li key={country}>
                      <div className="flex justify-between text-xs text-gray-600 dark:text-gray-400">
                        <span>
                          <span aria-hidden="true" className="mr-1.5">{flag(country)}</span>
                          {countryName(country)}
                        </span>
                        <span className="tabular-nums">{pct} % · {count}</span>
                      </div>
                      <div className="mt-1 h-2 rounded-full bg-gray-100 dark:bg-gray-800">
                        <div className="h-2 rounded-full bg-gray-800 dark:bg-gray-200" style={{ width: `${pct}%` }} />
                      </div>
                    </li>
                  );
                })}
                {otherCountriesCount > 0 && (
                  <li className="flex justify-between text-xs text-gray-500 dark:text-gray-400">
                    <span>{t("otherCountries")}</span>
                    <span className="tabular-nums">{Math.round((otherCountriesCount / countryTotal) * 100)} % · {otherCountriesCount}</span>
                  </li>
                )}
              </ul>
              <div className="space-y-2 text-xs text-gray-500 dark:text-gray-400">
                <p>{t("countriesHint")}</p>
                <p>
                  <a href="https://db-ip.com" target="_blank" rel="noopener noreferrer" className="underline hover:text-gray-700 dark:hover:text-gray-200">
                    {t("countriesCredit")}
                  </a>
                </p>
              </div>
            </div>
          )}
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 space-y-4">
            <h2 className="text-sm font-medium text-gray-700 dark:text-gray-300">{t("devices")}</h2>
            {humanClickCount === 0 ? (
              <p className="text-sm text-gray-400 dark:text-gray-600">{t("noData")}</p>
            ) : (
              <ul className="space-y-3">
                {(["mobile", "desktop", "tablet"] as Device[]).map((d) => {
                  const pct = Math.round((devices[d] / humanClickCount) * 100);
                  return (
                    <li key={d}>
                      <div className="flex justify-between text-xs text-gray-600 dark:text-gray-400">
                        <span>{t(`device_${d}` as "device_mobile")}</span>
                        <span className="tabular-nums">{pct} % · {devices[d]}</span>
                      </div>
                      <div className="mt-1 h-2 rounded-full bg-gray-100 dark:bg-gray-800">
                        <div className="h-2 rounded-full bg-gray-800 dark:bg-gray-200" style={{ width: `${pct}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            <a
              href={`/api/analytics/export?period=${period}`}
              className="inline-block rounded-lg border border-gray-200 dark:border-gray-700 px-3 py-1.5 text-xs font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
            >
              {t("exportCsv")}
            </a>
          </div>

          <div className="lg:col-span-2 bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-medium text-gray-700 dark:text-gray-300">{t("heatmapTitle")}</h2>
              <span className="text-[11px] text-gray-400 dark:text-gray-500">{t("heatmapTimezone", { tz: ANALYTICS_TZ })}</span>
            </div>
            {humanClickCount === 0 ? (
              <p className="text-sm text-gray-400 dark:text-gray-600">{t("noData")}</p>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <div className="grid min-w-[480px] gap-[2px]" style={{ gridTemplateColumns: "1.75rem repeat(24, minmax(0, 1fr))" }}>
                    <span />
                    {Array.from({ length: 24 }, (_, h) => (
                      <span key={h} className="text-center text-[9px] text-gray-400 dark:text-gray-600 tabular-nums">{h % 3 === 0 ? h : ""}</span>
                    ))}
                    {grid.map((row, day) => (
                      <Fragment key={day}>
                        <span className="text-[10px] leading-4 text-gray-500 dark:text-gray-400">{weekdays[day]}</span>
                        {row.map((count, hour) => (
                          <span
                            key={`${day}-${hour}`}
                            title={`${weekdays[day]} ${hour}h — ${count}`}
                            className="h-4 rounded-[3px] bg-indigo-500"
                            style={{ opacity: count === 0 ? 0.06 : 0.2 + 0.8 * (count / gridMax) }}
                          />
                        ))}
                      </Fragment>
                    ))}
                  </div>
                </div>
                {peak && (
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {t("heatmapPeak", { day: weekdaysLong[peak.day], hour: peak.hour })}
                  </p>
                )}
              </>
            )}
          </div>
        </div>
        </>
      ) : (
        <Link
          href="/premium"
          className="block rounded-xl border border-dashed border-amber-300 dark:border-amber-700 bg-amber-50/50 dark:bg-amber-900/10 p-6 hover:bg-amber-50 dark:hover:bg-amber-900/20 transition-colors"
        >
          <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">🔒 {t("lockedTitle")}</p>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{t("lockedText")}</p>
        </Link>
      )}

      {/* ── Table ─────────────────────────────────────────────────── */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-800">
              <th className="text-left px-4 py-3 text-gray-500 dark:text-gray-400 font-medium">
                {t("linkColumn")}
                <span className="ml-2 text-xs text-gray-400 dark:text-gray-600 font-normal">
                  — {t("clickToFilter")}
                </span>
              </th>
              <th className="text-right px-4 py-3 text-gray-500 dark:text-gray-400 font-medium">
                {t("clicksColumn")}
              </th>
            </tr>
          </thead>
          <tbody>
            <AnalyticsLinkTable
              links={sortedLinks.map((l) => ({
                id: l.id,
                title: l.title,
                url: l.url,
                totalClicks: l._count.clicks,
              }))}
              selectedIds={selectedIds}
              clearLabel={t("clearSelection")}
            />
          </tbody>
        </table>
      </div>

      <ExcludedIpsSection initial={excludedIps} currentIp={currentIp} max={MAX_EXCLUDED_IPS} />
    </div>
  );
}

function StatCard({
  label,
  value,
  trend,
  trendLabel,
  hint,
}: {
  label: string;
  value: number | string;
  trend?: number | null;
  trendLabel?: (key: "trendVsLastWeek", values: { sign: string; pct: number }) => string;
  hint?: string;
}) {
  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
      <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
      <p className="text-3xl font-bold text-gray-900 dark:text-gray-100 mt-1">{value}</p>
      {trend != null && trendLabel && (
        <p className={`text-xs mt-2 font-medium ${trend >= 0 ? "text-green-600" : "text-red-500"}`}>
          {trendLabel("trendVsLastWeek", { sign: trend >= 0 ? "+" : "", pct: Math.abs(trend) })}
        </p>
      )}
      {hint && <p className="text-xs mt-2 text-gray-400 dark:text-gray-500">{hint}</p>}
    </div>
  );
}
