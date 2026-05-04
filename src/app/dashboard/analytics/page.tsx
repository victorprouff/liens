import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import Link from "next/link";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AnalyticsLinkTable } from "@/components/dashboard/AnalyticsLinkTable";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("analytics") };
}

type Period = "24h" | "3d" | "7d" | "30d";
const VALID_PERIODS: Period[] = ["24h", "3d", "7d", "30d"];
const PERIOD_DAYS: Record<Period, number> = { "24h": 1, "3d": 3, "7d": 7, "30d": 30 };

interface Props {
  searchParams: Promise<{ period?: string; links?: string }>;
}

export default async function AnalyticsPage({ searchParams }: Props) {
  const session = await auth();
  if (!session) redirect("/login");

  const sp = await searchParams;
  const period = (VALID_PERIODS.includes(sp.period as Period) ? sp.period : "30d") as Period;
  const days = PERIOD_DAYS[period];
  const hourly = period === "24h" || period === "3d";
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();

  const thirtyDaysAgo = new Date(now - 30 * 86_400_000);

  const [links, thirtyDayClicks, allTimeTotal, t] = await Promise.all([
    db.link.findMany({
      where: { userId: session.user.id, type: "link" },
      orderBy: { position: "asc" },
      include: { _count: { select: { clicks: true } } },
    }),
    db.click.findMany({
      where: { userId: session.user.id, clickedAt: { gte: thirtyDaysAgo } },
      select: { clickedAt: true, linkId: true },
    }),
    db.click.count({ where: { userId: session.user.id } }),
    getTranslations("analytics"),
  ]);

  // Validate selectedIds against real link IDs
  const validLinkIds = new Set(links.map((l) => l.id));
  const selectedIds = (sp.links ?? "")
    .split(",")
    .filter((id) => id && validLinkIds.has(id));

  // ── Stats (fixed windows) ────────────────────────────────────────
  const last30 = thirtyDayClicks.length;
  const sevenDaysAgo = new Date(now - 7 * 86_400_000);
  const fourteenDaysAgo = new Date(now - 14 * 86_400_000);
  const last7 = thirtyDayClicks.filter((c) => c.clickedAt >= sevenDaysAgo).length;
  const prev7 = thirtyDayClicks.filter(
    (c) => c.clickedAt >= fourteenDaysAgo && c.clickedAt < sevenDaysAgo
  ).length;
  const trendPct = prev7 === 0 ? null : Math.round(((last7 - prev7) / prev7) * 100);

  // ── Build chart data helper ──────────────────────────────────────
  const periodStart = new Date(now - days * 86_400_000);
  const periodClicks = thirtyDayClicks.filter((c) => c.clickedAt >= periodStart);

  function buildChartData(clicks: typeof periodClicks) {
    const byBucket: Record<string, number> = {};
    for (const { clickedAt } of clicks) {
      const key = hourly
        ? new Date(Math.floor(clickedAt.getTime() / 3_600_000) * 3_600_000)
            .toISOString()
            .slice(0, 13)
        : clickedAt.toISOString().split("T")[0];
      byBucket[key] = (byBucket[key] ?? 0) + 1;
    }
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

  const chartData = buildChartData(periodClicks);
  const chartMax = Math.max(...chartData.map((d) => d.clicks), 1);

  // ── Per-link filtered chart ──────────────────────────────────────
  const selectedPeriodClicks =
    selectedIds.length > 0
      ? periodClicks.filter((c) => selectedIds.includes(c.linkId))
      : [];
  const selectedChartData = selectedIds.length > 0 ? buildChartData(selectedPeriodClicks) : [];
  const selectedChartMax = Math.max(...selectedChartData.map((d) => d.clicks), 1);
  const selectedLinksInfo = links.filter((l) => selectedIds.includes(l.id));

  const sortedLinks = [...links].sort((a, b) => b._count.clicks - a._count.clicks);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t("pageTitle")}</h1>

      {/* ── Stats ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard label={t("totalClicks")} value={allTimeTotal} />
        <StatCard label={t("last30Days")} value={last30} />
        <StatCard label={t("last7Days")} value={last7} />
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
          <p className="text-sm text-gray-500 dark:text-gray-400">{t("activeLinks")}</p>
          <p className="text-3xl font-bold text-gray-900 dark:text-gray-100 mt-1">
            {links.filter((l) => l.enabled).length}
          </p>
          {trendPct !== null && (
            <p className={`text-xs mt-2 font-medium ${trendPct >= 0 ? "text-green-600" : "text-red-500"}`}>
              {t("trendVsLastWeek", { sign: trendPct >= 0 ? "+" : "", pct: Math.abs(trendPct) })}
            </p>
          )}
        </div>
      </div>

      {/* ── Global chart ──────────────────────────────────────────── */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h2 className="text-sm font-medium text-gray-700 dark:text-gray-300">{t("chartTitle")}</h2>
          <div className="flex gap-1 bg-gray-100 dark:bg-gray-800 rounded-lg p-1">
            {VALID_PERIODS.map((p) => (
              <Link
                key={p}
                href={`?period=${p}${selectedIds.length > 0 ? `&links=${selectedIds.join(",")}` : ""}`}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                  period === p
                    ? "bg-white dark:bg-gray-700 shadow text-gray-900 dark:text-gray-100"
                    : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                }`}
              >
                {t(`period${p}` as "period24h")}
              </Link>
            ))}
          </div>
        </div>

        {periodClicks.length === 0 ? (
          <p className="text-sm text-gray-400 dark:text-gray-600 py-8 text-center">{t("noData")}</p>
        ) : (
          <>
            <div className="flex items-end gap-px h-28">
              {chartData.map((d, i) => (
                <div
                  key={i}
                  title={`${d.tooltip} — ${d.clicks}`}
                  className={`flex-1 rounded-t-sm transition-colors ${
                    d.clicks === 0
                      ? "bg-gray-100 dark:bg-gray-800"
                      : "bg-gray-800 dark:bg-gray-200 hover:bg-gray-600 dark:hover:bg-gray-100"
                  }`}
                  style={{
                    height: d.clicks === 0 ? "3px" : `${Math.max((d.clicks / chartMax) * 100, 4)}%`,
                  }}
                />
              ))}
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

          {selectedPeriodClicks.length === 0 ? (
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
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
      <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
      <p className="text-3xl font-bold text-gray-900 dark:text-gray-100 mt-1">{value}</p>
    </div>
  );
}
