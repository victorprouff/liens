"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { dismissOnboardingAction } from "@/app/dashboard/links/actions";

export interface OnboardingStep {
  key: "avatar" | "profile" | "links" | "infos" | "share";
  done: boolean;
  href: string;
}

/** "Get started" card on the Links page: what's left to have a finished page. */
export function OnboardingChecklist({ steps }: { steps: OnboardingStep[] }) {
  const t = useTranslations("onboarding");
  const [hidden, setHidden] = useState(false);
  const [pending, startTransition] = useTransition();
  if (hidden) return null;

  const doneCount = steps.filter((s) => s.done).length;
  const pct = Math.round((doneCount / steps.length) * 100);

  return (
    <section className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-semibold text-gray-900 dark:text-gray-100">{t("title")}</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{t("subtitle", { done: doneCount, total: steps.length })}</p>
        </div>
        <button
          type="button"
          disabled={pending}
          onClick={() => startTransition(async () => { setHidden(true); await dismissOnboardingAction(); })}
          className="shrink-0 text-xs text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors"
        >
          {t("dismiss")}
        </button>
      </div>

      <div className="h-1.5 rounded-full bg-gray-100 dark:bg-gray-800" aria-hidden>
        <div className="h-1.5 rounded-full bg-green-500 transition-all" style={{ width: `${pct}%` }} />
      </div>

      <ol className="grid gap-2 sm:grid-cols-2">
        {steps.map((step) => (
          <li key={step.key}>
            <Link
              href={step.href}
              className={`flex items-start gap-3 rounded-lg px-3 py-2.5 transition-colors ${
                step.done ? "bg-gray-50 dark:bg-gray-800/50" : "border border-gray-200 dark:border-gray-700 hover:border-gray-400 dark:hover:border-gray-500"
              }`}
            >
              <span
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] ${
                  step.done ? "bg-green-500 text-white" : "border-2 border-gray-300 dark:border-gray-600"
                }`}
                aria-hidden
              >
                {step.done ? "✓" : ""}
              </span>
              <span className="min-w-0">
                <span className={`block text-sm font-medium ${step.done ? "text-gray-400 dark:text-gray-500 line-through" : "text-gray-900 dark:text-gray-100"}`}>
                  {t(`steps.${step.key}.title`)}
                  <span className="sr-only"> — {step.done ? t("done") : t("todo")}</span>
                </span>
                {!step.done && (
                  <span className="block text-xs text-gray-500 dark:text-gray-400 mt-0.5">{t(`steps.${step.key}.desc`)}</span>
                )}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
