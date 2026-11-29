"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { setMonthlyRecapAction } from "../actions";

/** Monthly statistics email (Premium): on/off. */
export function RecapSection({ enabled, justUnsubscribed }: { enabled: boolean; justUnsubscribed: boolean }) {
  const t = useTranslations("settings");
  const [on, setOn] = useState(enabled);
  const [pending, startTransition] = useTransition();

  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-6 space-y-3">
      <h2 className="font-semibold text-gray-900 dark:text-gray-100">{t("recapTitle")}</h2>
      <label className="flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          checked={on}
          disabled={pending}
          onChange={(e) => {
            const next = e.target.checked;
            setOn(next);
            startTransition(() => setMonthlyRecapAction(next));
          }}
          className="mt-0.5 h-4 w-4 accent-gray-900 dark:accent-gray-100"
        />
        <span>
          <span className="block text-sm text-gray-800 dark:text-gray-200">{t("recapLabel")}</span>
          <span className="block text-xs text-gray-400 dark:text-gray-500 mt-0.5">{t("recapHint")}</span>
        </span>
      </label>
      {justUnsubscribed && !on && <p className="text-xs text-green-600 dark:text-green-400">{t("recapUnsubscribed")}</p>}
    </div>
  );
}
