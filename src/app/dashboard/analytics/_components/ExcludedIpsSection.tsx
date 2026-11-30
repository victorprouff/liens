"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { saveExcludedIpsAction } from "../actions";

/**
 * Statistics exclusions: the owner's own visits are never counted while
 * signed in; this list adds IPs or ranges (e.g. the shop's wifi).
 */
export function ExcludedIpsSection({ initial, currentIp, max }: { initial: string[]; currentIp: string | null; max: number }) {
  const t = useTranslations("analytics");
  const [ips, setIps] = useState(initial);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save(next: string[]) {
    setError(null);
    startTransition(async () => {
      const res = await saveExcludedIpsAction(next);
      if (res.ok) {
        setIps(res.ips);
        setDraft("");
      } else {
        setError(res.error === "max" ? t("excludeMax", { max }) : t("excludeInvalid"));
      }
    });
  }

  const currentExcluded = currentIp !== null && ips.includes(currentIp);

  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 space-y-3">
      <h2 className="text-sm font-medium text-gray-700 dark:text-gray-300">{t("excludeTitle")}</h2>
      <p className="text-xs text-gray-500 dark:text-gray-400">{t("excludeOwner")}</p>
      <p className="text-xs text-gray-500 dark:text-gray-400">{t("excludeIpsHint")}</p>

      {ips.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {ips.map((ip) => (
            <li key={ip} className="flex items-center gap-1 rounded-full bg-gray-100 dark:bg-gray-800 pl-3 pr-1 py-0.5 text-xs text-gray-700 dark:text-gray-300">
              <span className="font-mono">{ip}</span>
              <button
                type="button"
                disabled={pending}
                onClick={() => save(ips.filter((x) => x !== ip))}
                aria-label={t("excludeRemove", { ip })}
                className="rounded-full px-1.5 text-gray-400 hover:text-red-500"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (draft.trim()) save([...ips, draft]);
        }}
      >
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={t("excludePlaceholder")}
          className="min-w-0 flex-1 rounded-lg border border-gray-200 dark:border-gray-700 bg-transparent px-3 py-1.5 text-sm font-mono text-gray-900 dark:text-gray-100"
        />
        <button
          type="submit"
          disabled={pending || !draft.trim()}
          className="rounded-lg bg-gray-900 dark:bg-gray-100 px-3 py-1.5 text-xs font-medium text-white dark:text-gray-900 disabled:opacity-50"
        >
          {t("excludeAdd")}
        </button>
        {currentIp && !currentExcluded && (
          <button
            type="button"
            disabled={pending}
            onClick={() => save([...ips, currentIp])}
            className="rounded-lg border border-gray-200 dark:border-gray-700 px-3 py-1.5 text-xs font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            {t("excludeAddMine", { ip: currentIp })}
          </button>
        )}
      </form>
      {currentExcluded && <p className="text-xs text-green-600 dark:text-green-400">{t("excludeMineDone")}</p>}
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}
