import { db } from "@/lib/db";

/**
 * Data retention (GDPR): after 13 months a click keeps only its date and its
 * link. The truncated IP, the user agent and the referer are erased, so the
 * totals stay right while nothing personal is kept forever.
 * The Stats page never looks further back than 12 months.
 */
export const CLICK_DETAILS_RETENTION_MONTHS = 13;

export async function anonymizeOldClicks(): Promise<number> {
  return db.$executeRaw`
    UPDATE "Click" SET "ip" = NULL, "userAgent" = NULL, "referer" = NULL
     WHERE "clickedAt" < now() - make_interval(months => ${CLICK_DETAILS_RETENTION_MONTHS})
       AND ("ip" IS NOT NULL OR "userAgent" IS NOT NULL OR "referer" IS NOT NULL)`;
}

/** Contact form messages are deleted after 12 months. */
export async function deleteOldContactMessages(): Promise<number> {
  const { count } = await db.contactMessage.deleteMany({
    where: { createdAt: { lt: new Date(Date.now() - 365 * 86_400_000) } },
  });
  return count;
}

const DAY_MS = 86_400_000;
let started = false;

/** Background jobs: retention (daily), the monthly recap (hourly check) and block syncs. */
export function startRetentionJobs(): void {
  if (started) return;
  started = true;
  const run = () => {
    anonymizeOldClicks()
      .then((n) => { if (n > 0) console.log(`[retention] ${n} old click(s) anonymised`); })
      .catch((err) => console.error("[retention] failed:", err));
    deleteOldContactMessages()
      .then((n) => { if (n > 0) console.log(`[retention] ${n} old contact message(s) deleted`); })
      .catch((err) => console.error("[retention] failed:", err));
  };
  setTimeout(run, 60_000).unref();
  setInterval(run, DAY_MS).unref();

  // Monthly recap: checked every hour, sends only what is due (idempotent).
  const recap = () => {
    import("@/lib/monthly-recap")
      .then(({ sendMonthlyRecaps }) => sendMonthlyRecaps())
      .catch((err) => console.error("[recap] failed:", err));
  };
  setTimeout(recap, 90_000).unref();
  setInterval(recap, 3_600_000).unref();

  // One-off "what did you miss?" email, ~7 days after signup (off unless FEEDBACK_EMAIL_ENABLED="true").
  const feedbackEmail = () => {
    import("@/lib/feedback-email")
      .then(({ sendFeedbackEmails }) => sendFeedbackEmails())
      .catch((err) => console.error("[feedback-email] failed:", err));
  };
  setTimeout(feedbackEmail, 100_000).unref();
  setInterval(feedbackEmail, 3_600_000).unref();

  // Synced blocks (calendar, HelloAsso, Google listing): those due are refreshed every 30 min check.
  const sync = () => {
    import("@/lib/sync/run")
      .then(({ syncDueSources }) => syncDueSources())
      .then((n) => { if (n > 0) console.log(`[sync] ${n} block(s) refreshed`); })
      .catch((err) => console.error("[sync] failed:", err));
  };
  setTimeout(sync, 120_000).unref();
  setInterval(sync, 30 * 60_000).unref();
}
