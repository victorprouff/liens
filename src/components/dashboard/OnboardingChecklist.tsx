"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { dismissOnboardingAction } from "@/app/dashboard/links/actions";
import type { OnboardingStep } from "@/lib/onboarding";

/**
 * "Get started" card shown above every dashboard tab until the page is
 * complete or the user hides it. Expanded on the Links page, a one-line bar
 * elsewhere; the steps are refreshed each time the user changes tab.
 */
export function OnboardingChecklist({ initialSteps }: { initialSteps: OnboardingStep[] }) {
  const t = useTranslations("onboarding");
  const pathname = usePathname();
  const [steps, setSteps] = useState<OnboardingStep[] | null>(initialSteps);
  const [hidden, setHidden] = useState(false);
  // null = automatic (expanded on the Links page only); a click fixes it.
  const [expandedChoice, setExpandedChoice] = useState<boolean | null>(null);
  const [pending, startTransition] = useTransition();
  const firstRender = useRef(true);

  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    let cancelled = false;
    fetch("/api/onboarding", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { steps: OnboardingStep[] | null } | null) => { if (!cancelled && data) setSteps(data.steps); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [pathname]);

  if (hidden || !steps) return null;

  const expanded = expandedChoice ?? pathname === "/dashboard/links";
  const doneCount = steps.filter((s) => s.done).length;
  const pct = Math.round((doneCount / steps.length) * 100);
  const next = steps.find((s) => !s.done);

  function dismiss() {
    startTransition(async () => { setHidden(true); await dismissOnboardingAction(); });
  }

  const toggle = (
    <button
      type="button"
      onClick={() => setExpandedChoice(!expanded)}
      aria-expanded={expanded}
      className="shrink-0 text-xs text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200 transition-colors"
    >
      {expanded ? t("collapse") : t("expand")}
    </button>
  );
  const hide = (
    <button type="button" disabled={pending} onClick={dismiss} className="shrink-0 text-xs text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors">
      {t("dismiss")}
    </button>
  );

  if (!expanded) {
    return (
      <section className="mb-6 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="text-sm font-semibold text-gray-900 dark:text-gray-100">{t("title")}</span>
        <span className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400 tabular-nums">
          <span className="h-1.5 w-16 rounded-full bg-gray-100 dark:bg-gray-800" aria-hidden>
            <span className="block h-1.5 rounded-full bg-green-500" style={{ width: `${pct}%` }} />
          </span>
          {doneCount}/{steps.length}
        </span>
        {next && (
          <Link href={next.href} className="min-w-0 flex-1 truncate text-sm text-gray-700 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white">
            {t("nextStep")} <span className="font-medium underline underline-offset-2">{t(`steps.${next.key}.title`)}</span> →
          </Link>
        )}
        <span className="ml-auto flex items-center gap-4">{toggle}{hide}</span>
      </section>
    );
  }

  return (
    <section className="mb-6 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-semibold text-gray-900 dark:text-gray-100">{t("title")}</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{t("subtitle", { done: doneCount, total: steps.length })}</p>
        </div>
        <span className="flex items-center gap-4">{toggle}{hide}</span>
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
