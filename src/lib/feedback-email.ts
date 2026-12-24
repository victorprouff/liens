import { createHmac, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { ONLINE_ACCOUNT } from "@/lib/email-check";
import { sendMail, adminEmail } from "@/lib/mailer";
import { getAppUrl } from "@/lib/app-url";
import { getProfileUrl } from "@/lib/utils";
import { emailTranslator } from "@/lib/email-i18n";

/**
 * One-off "what did you miss?" email (liens.app only), about 7 days after
 * signup, to accounts whose page still has no block of their own (only the
 * example links, or nothing) and that never sent feedback. Personal tone,
 * replies go straight to the founder (Reply-To), never a follow-up.
 *
 * Off unless FEEDBACK_EMAIL_ENABLED="true". Only accounts created 7 to 10
 * days ago are eligible, so turning it on never writes to older signups.
 * feedbackEmailAt makes the hourly job idempotent.
 */

const TZ = "Europe/Paris";
const DAY_MS = 86_400_000;
const MIN_AGE_DAYS = 7;
const MAX_AGE_DAYS = 10;
const SEND_HOURS = { from: 10, to: 18 }; // Paris time, like a person writing during the day
const BATCH = 20;

export function feedbackEmailEnabled(): boolean {
  return process.env.MULTI_TENANT === "true" && process.env.FEEDBACK_EMAIL_ENABLED === "true";
}

// ── Unsubscribe link ─────────────────────────────────────────────────────────

function sign(userId: string): string {
  return createHmac("sha256", process.env.AUTH_SECRET ?? "").update(`product-emails:${userId}`).digest("base64url").slice(0, 32);
}

export function productUnsubscribeUrl(userId: string): string {
  return `${getAppUrl()}/api/emails/unsubscribe?u=${encodeURIComponent(userId)}&s=${sign(userId)}`;
}

export function verifyProductUnsubscribe(userId: string, signature: string): boolean {
  const expected = Buffer.from(sign(userId));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

// ── Email ────────────────────────────────────────────────────────────────────

type EmailUser = { id: string; username: string; displayName: string | null; language: string | null; createdAt: Date };

/**
 * "new": the J+7 email. "older": the same question for accounts that signed
 * up before the J+7 email existed, sent once by hand from the admin page.
 */
export async function buildFeedbackEmail(user: EmailUser, variant: "new" | "older" = "new") {
  const { locale, t } = await emailTranslator(user.language, "feedbackEmail");
  const signupDate = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric", timeZone: TZ }).format(user.createdAt);
  const params = { pageUrl: getProfileUrl(user.username), feedbackUrl: `${getAppUrl()}/dashboard/feedback?type=missing`, date: signupDate };
  const text = [
    user.displayName ? t("helloName", { name: user.displayName }) : t("hello"),
    "",
    variant === "new" ? t("body", params) : t("bodyOlder", params),
    "",
    "—",
    variant === "new" ? t("why", { date: signupDate }) : t("whyOlder"),
    t("unsubscribe", { url: productUnsubscribeUrl(user.id) }),
  ].join("\n");
  return { subject: t("subject"), text };
}

async function sendOne(user: EmailUser & { email: string }, variant: "new" | "older", to = user.email) {
  const { subject, text } = await buildFeedbackEmail(user, variant);
  await sendMail({
    to,
    subject,
    text,
    ...(adminEmail ? { replyTo: adminEmail } : {}),
    headers: {
      "List-Unsubscribe": `<${productUnsubscribeUrl(user.id)}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  });
}

// ── Job ──────────────────────────────────────────────────────────────────────

function parisHour(date: Date): number {
  return Number(new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", hourCycle: "h23" }).format(date));
}

let running = false;

/** Sends the emails due now. Returns how many were sent. */
export async function sendFeedbackEmails(now = new Date()): Promise<number> {
  if (!feedbackEmailEnabled() || running) return 0;
  const hour = parisHour(now);
  if (hour < SEND_HOURS.from || hour >= SEND_HOURS.to) return 0;

  running = true;
  let sent = 0;
  try {
    for (;;) {
      const users = await db.user.findMany({
        where: {
          ...ONLINE_ACCOUNT, // never to an address nobody confirmed
          noProductEmails: false,
          feedbackEmailAt: null,
          createdAt: { gte: new Date(now.getTime() - MAX_AGE_DAYS * DAY_MS), lte: new Date(now.getTime() - MIN_AGE_DAYS * DAY_MS) },
          links: { none: { isExample: false } }, // nothing added by the user
          feedbacks: { none: {} },
        },
        select: { id: true, email: true, username: true, displayName: true, language: true, createdAt: true },
        take: BATCH,
      });
      if (users.length === 0) break;

      for (const user of users) {
        try {
          await sendOne(user, "new");
          sent++;
        } catch (err) {
          console.error(`[feedback-email] ${user.id} failed:`, err);
        }
        // Marked even on failure: one attempt only, never a second email.
        await db.user.update({ where: { id: user.id }, data: { feedbackEmailAt: now } });
      }
    }
  } finally {
    running = false;
  }
  if (sent > 0) console.log(`[feedback-email] ${sent} email(s) sent`);
  return sent;
}

// ── Older accounts (sent by hand from the admin page) ────────────────────────

const OLDER_BATCH = 25;
const OLDER_DELAY_MS = 1_000; // gentle on the SMTP server

/** Accounts older than the J+7 window that never got the question nor gave feedback. */
function olderAccountsWhere(now: Date) {
  return {
    ...ONLINE_ACCOUNT, // never to an address nobody confirmed
    isAdmin: false,
    noProductEmails: false,
    feedbackEmailAt: null,
    createdAt: { lt: new Date(now.getTime() - MAX_AGE_DAYS * DAY_MS) },
    feedbacks: { none: {} },
  };
}

export async function olderAccountsStats(now = new Date()) {
  const [remaining, sent] = await Promise.all([
    db.user.count({ where: olderAccountsWhere(now) }),
    db.user.count({ where: { feedbackEmailAt: { not: null }, createdAt: { lt: new Date(now.getTime() - MAX_AGE_DAYS * DAY_MS) } } }),
  ]);
  return { remaining, sent, batch: OLDER_BATCH };
}

/** Sends the "older" email to an admin's own address, to proofread it. */
export async function sendOlderPreview(adminId: string): Promise<string | null> {
  const admin = await db.user.findUnique({ where: { id: adminId }, select: { id: true, email: true, username: true, displayName: true, language: true, createdAt: true } });
  if (!admin) return null;
  await sendOne(admin, "older");
  return admin.email;
}

let olderRunning = false;

/** Sends the next batch to older accounts. Each account gets it once, ever. */
export async function sendOlderBatch(now = new Date()): Promise<{ sent: number; failed: number }> {
  if (olderRunning) return { sent: 0, failed: 0 };
  olderRunning = true;
  let sent = 0;
  let failed = 0;
  try {
    const users = await db.user.findMany({
      where: olderAccountsWhere(now),
      orderBy: { createdAt: "asc" },
      select: { id: true, email: true, username: true, displayName: true, language: true, createdAt: true },
      take: OLDER_BATCH,
    });
    for (const user of users) {
      try {
        await sendOne(user, "older");
        sent++;
      } catch (err) {
        // Stop at the first failure without marking: a broken SMTP setup must not use up the batch.
        failed++;
        console.error(`[feedback-email] older ${user.id} failed:`, err);
        break;
      }
      await db.user.update({ where: { id: user.id }, data: { feedbackEmailAt: new Date() } });
      await new Promise((r) => setTimeout(r, OLDER_DELAY_MS));
    }
  } finally {
    olderRunning = false;
  }
  if (sent > 0) console.log(`[feedback-email] ${sent} older account email(s) sent`);
  return { sent, failed };
}
