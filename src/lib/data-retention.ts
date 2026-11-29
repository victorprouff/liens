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

const DAY_MS = 86_400_000;
let started = false;

/** Runs the retention jobs shortly after start-up, then once a day. */
export function startRetentionJobs(): void {
  if (started) return;
  started = true;
  const run = () => {
    anonymizeOldClicks()
      .then((n) => { if (n > 0) console.log(`[retention] ${n} old click(s) anonymised`); })
      .catch((err) => console.error("[retention] failed:", err));
  };
  setTimeout(run, 60_000).unref();
  setInterval(run, DAY_MS).unref();
}
