import { createHmac, timingSafeEqual } from "node:crypto";
import { createTranslator } from "next-intl";
import { db } from "@/lib/db";
import { sendMail } from "@/lib/mailer";
import { getAppUrl } from "@/lib/app-url";
import { getPublicProfileUrl } from "@/lib/custom-domain";

/**
 * Monthly statistics email (Premium, SaaS only): on the 1st of each month,
 * from 8 AM Paris time, every Premium user gets last month's visits, clicks
 * and top links, compared with the month before. lastRecapAt makes it
 * idempotent, so the hourly job can run any number of times (and catches up
 * if the server was down on the 1st).
 */

const TZ = "Europe/Paris";
const SEND_FROM_HOUR = 8;
const BATCH = 50;
const LOCALES = ["fr", "en", "es", "de", "it"] as const;

// ── Time zone helpers ────────────────────────────────────────────────────────

function zonedParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: TZ, year: "numeric", month: "numeric", day: "numeric", hour: "numeric", hourCycle: "h23" }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour") };
}

/** UTC instant of 00:00 Paris time on the 1st of a month (month 1–12, may overflow). */
export function parisMonthStart(year: number, month: number): Date {
  const guess = new Date(Date.UTC(year, month - 1, 1));
  const p = zonedParts(guess); // Paris wall clock at that UTC instant (01:00 or 02:00)
  return new Date(guess.getTime() - p.hour * 3_600_000);
}

// ── Unsubscribe link ─────────────────────────────────────────────────────────

function sign(userId: string): string {
  return createHmac("sha256", process.env.AUTH_SECRET ?? "").update(`recap:${userId}`).digest("base64url").slice(0, 32);
}

export function unsubscribeUrl(userId: string): string {
  return `${getAppUrl()}/api/recap/unsubscribe?u=${encodeURIComponent(userId)}&s=${sign(userId)}`;
}

export function verifyUnsubscribe(userId: string, signature: string): boolean {
  const expected = Buffer.from(sign(userId));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

// ── Stats ────────────────────────────────────────────────────────────────────

interface RecapStats {
  views: number;
  clicks: number;
  prevViews: number;
  prevClicks: number;
  topLinks: { title: string; clicks: number }[];
  topSource: { source: string; count: number } | null;
}

async function statsFor(userId: string, prevStart: Date, start: Date, end: Date): Promise<RecapStats> {
  const [[c], [v], top, src] = await Promise.all([
    db.$queryRaw<{ cur: bigint; prev: bigint }[]>`
      SELECT count(*) FILTER (WHERE "clickedAt" >= ${start}) AS cur,
             count(*) FILTER (WHERE "clickedAt" < ${start}) AS prev
        FROM "Click" WHERE "userId" = ${userId} AND "clickedAt" >= ${prevStart} AND "clickedAt" < ${end}`,
    db.$queryRaw<{ cur: bigint; prev: bigint }[]>`
      SELECT count(*) FILTER (WHERE "viewedAt" >= ${start}) AS cur,
             count(*) FILTER (WHERE "viewedAt" < ${start}) AS prev
        FROM "PageView" WHERE "userId" = ${userId} AND "viewedAt" >= ${prevStart} AND "viewedAt" < ${end}`,
    db.$queryRaw<{ title: string; clicks: bigint }[]>`
      SELECT l.title, count(*) AS clicks FROM "Click" c JOIN "Link" l ON l.id = c."linkId"
       WHERE c."userId" = ${userId} AND c."clickedAt" >= ${start} AND c."clickedAt" < ${end}
       GROUP BY l.id, l.title ORDER BY clicks DESC LIMIT 3`,
    db.$queryRaw<{ source: string; count: bigint }[]>`
      SELECT source, count(*) AS count FROM "PageView"
       WHERE "userId" = ${userId} AND "viewedAt" >= ${start} AND "viewedAt" < ${end}
       GROUP BY source ORDER BY count DESC LIMIT 1`,
  ]);
  return {
    clicks: Number(c.cur), prevClicks: Number(c.prev),
    views: Number(v.cur), prevViews: Number(v.prev),
    topLinks: top.map((r) => ({ title: r.title, clicks: Number(r.clicks) })),
    topSource: src[0] ? { source: src[0].source, count: Number(src[0].count) } : null,
  };
}

// ── Email ────────────────────────────────────────────────────────────────────

type Locale = (typeof LOCALES)[number];

async function translator(language: string | null) {
  const locale: Locale = LOCALES.includes(language as Locale) ? (language as Locale) : "fr";
  const messages = (await import(`../../messages/${locale}.json`)).default;
  return { locale, t: createTranslator({ locale, messages, namespace: "recapEmail" }), tSources: createTranslator({ locale, messages, namespace: "analytics" }) };
}

function trend(cur: number, prev: number): string {
  if (prev === 0) return "";
  const pct = Math.round(((cur - prev) / prev) * 100);
  return ` (${pct > 0 ? "+" : ""}${pct} %)`;
}

export async function buildRecapEmail(
  user: { id: string; username: string; displayName: string | null; language: string | null },
  stats: RecapStats,
  monthStart: Date,
) {
  const { locale, t, tSources } = await translator(user.language);
  const month = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: TZ }).format(monthStart);
  const appUrl = getAppUrl();
  const nf = new Intl.NumberFormat(locale);

  const lines = [
    t("hello", { name: user.displayName || user.username }),
    "",
    t("intro", { month }),
    "",
    `• ${t("views")} : ${nf.format(stats.views)}${trend(stats.views, stats.prevViews)}`,
    `• ${t("clicks")} : ${nf.format(stats.clicks)}${trend(stats.clicks, stats.prevClicks)}`,
  ];
  if (stats.views > 0) lines.push(`• ${t("clickRate")} : ${Math.min(100, Math.round((stats.clicks / stats.views) * 100))} %`);
  if (stats.topSource) {
    const key = `source_${stats.topSource.source}`;
    const label = tSources.has(key) ? tSources(key) : stats.topSource.source;
    lines.push(`• ${t("topSource")} : ${label} (${nf.format(stats.topSource.count)})`);
  }
  if (stats.topLinks.length > 0) {
    lines.push("", t("topLinks"));
    stats.topLinks.forEach((l, i) => lines.push(`${i + 1}. ${l.title} — ${t("clickCount", { count: l.clicks })}`));
  }
  lines.push(
    "",
    t("details", { url: `${appUrl}/dashboard/analytics?period=90d` }),
    t("page", { url: await getPublicProfileUrl(user) }),
    "",
    t("signature"),
    "",
    "—",
    t("unsubscribe", { url: unsubscribeUrl(user.id) }),
  );

  return { subject: t("subject", { month }), text: lines.join("\n") };
}

// ── Job ──────────────────────────────────────────────────────────────────────

let running = false;

/** Sends the recaps due now. Returns how many emails were sent. */
export async function sendMonthlyRecaps(now = new Date()): Promise<number> {
  if (process.env.MULTI_TENANT !== "true" || running) return 0;
  const p = zonedParts(now);
  if (p.day === 1 && p.hour < SEND_FROM_HOUR) return 0;

  running = true;
  let sent = 0;
  try {
    const start = parisMonthStart(p.year, p.month - 1);
    const end = parisMonthStart(p.year, p.month);
    const prevStart = parisMonthStart(p.year, p.month - 2);

    for (;;) {
      const users = await db.user.findMany({
        where: {
          isPremium: true,
          isActive: true,
          monthlyRecap: true,
          createdAt: { lt: end },
          OR: [{ lastRecapAt: null }, { lastRecapAt: { lt: end } }],
        },
        select: { id: true, email: true, username: true, displayName: true, language: true },
        take: BATCH,
      });
      if (users.length === 0) break;

      for (const user of users) {
        try {
          const stats = await statsFor(user.id, prevStart, start, end);
          // Nothing happened on the page: no email (but the month counts as done).
          if (stats.views + stats.clicks > 0) {
            const { subject, text } = await buildRecapEmail(user, stats, start);
            await sendMail({
              to: user.email,
              subject,
              text,
              headers: {
                "List-Unsubscribe": `<${unsubscribeUrl(user.id)}>`,
                "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
              },
            });
            sent++;
          }
        } catch (err) {
          console.error(`[recap] ${user.id} failed:`, err);
        }
        // Marked even on failure: a broken address must not be retried every hour.
        await db.user.update({ where: { id: user.id }, data: { lastRecapAt: now } });
      }
    }
  } finally {
    running = false;
  }
  if (sent > 0) console.log(`[recap] ${sent} monthly recap(s) sent`);
  return sent;
}
