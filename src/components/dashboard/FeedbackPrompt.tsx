"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { snoozeFeedbackPrompt } from "@/app/dashboard/feedback/actions";

/**
 * Discreet "What's missing?" card above the dashboard tabs. It leads to the
 * feedback page; "Later" hides it (30 days, then for good) and sending a
 * message hides it too.
 */
export function FeedbackPrompt() {
  const t = useTranslations("feedbackPrompt");
  const pathname = usePathname();
  const [hidden, setHidden] = useState(false);
  const [pending, startTransition] = useTransition();

  if (hidden || pathname.startsWith("/dashboard/feedback")) return null;

  function later() {
    startTransition(async () => { setHidden(true); await snoozeFeedbackPrompt(); });
  }

  return (
    <section className="mb-6 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-2">
      <span aria-hidden className="text-lg">💬</span>
      <p className="min-w-[14rem] flex-1 text-sm text-gray-700 dark:text-gray-300">
        <span className="font-semibold text-gray-900 dark:text-gray-100">{t("question")}</span>{" "}
        {t("text")}
      </p>
      <span className="ml-auto flex items-center gap-4">
        <Link
          href="/dashboard/feedback?type=missing"
          className="rounded-lg bg-gray-900 dark:bg-white px-3 py-1.5 text-sm font-medium text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-gray-100 transition-colors"
        >
          {t("answer")}
        </Link>
        <button type="button" disabled={pending} onClick={later} className="text-xs text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors">
          {t("later")}
        </button>
      </span>
    </section>
  );
}
