"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { importDataAction } from "../actions";

export function ExportImportSection() {
  const t = useTranslations("settings");
  const [state, action, isPending] = useActionState(importDataAction, null);

  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-6 space-y-6">
      <h2 className="font-semibold text-gray-900 dark:text-gray-100">{t("dataTitle")}</h2>

      {/* Export */}
      <div className="space-y-2">
        <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{t("exportTitle")}</p>
        <p className="text-sm text-gray-500 dark:text-gray-400">{t("exportDescription")}</p>
        <a
          href="/api/export"
          download
          className="inline-block rounded-lg border border-gray-200 dark:border-gray-700 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
        >
          {t("exportButton")}
        </a>
      </div>

      <hr className="border-gray-100 dark:border-gray-800" />

      {/* Import */}
      <div className="space-y-2">
        <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{t("importTitle")}</p>
        <p className="text-sm text-gray-500 dark:text-gray-400">{t("importDescription")}</p>

        {state && "success" in state && (
          <p className="text-sm text-green-600 dark:text-green-400">{t(state.success)}</p>
        )}
        {state && "error" in state && (
          <p className="text-sm text-red-600 dark:text-red-400">{t(state.error)}</p>
        )}

        <form action={action} className="flex flex-wrap items-center gap-3">
          <input
            type="file"
            name="file"
            accept=".json,application/json"
            required
            className="text-sm text-gray-600 dark:text-gray-400 file:mr-3 file:rounded-lg file:border file:border-gray-200 dark:file:border-gray-700 file:bg-white dark:file:bg-gray-800 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-gray-700 dark:file:text-gray-300 file:cursor-pointer file:transition-colors file:hover:bg-gray-50 dark:file:hover:bg-gray-700"
          />
          <button
            type="submit"
            disabled={isPending}
            className="rounded-lg border border-gray-200 dark:border-gray-700 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-50 transition-colors"
          >
            {isPending ? t("saving") : t("importButton")}
          </button>
        </form>
      </div>
    </div>
  );
}
