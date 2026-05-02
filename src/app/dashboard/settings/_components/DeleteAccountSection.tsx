"use client";

import { useTranslations } from "next-intl";
import { deleteAccountAction } from "../actions";

export function DeleteAccountSection() {
  const t = useTranslations("settings");

  return (
    <div className="rounded-xl border border-red-200 dark:border-red-900/50 bg-white dark:bg-gray-900 p-6 space-y-4">
      <div>
        <h2 className="font-semibold text-red-600 dark:text-red-400">{t("deleteTitle")}</h2>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{t("deleteDescription")}</p>
      </div>
      <form
        action={deleteAccountAction}
        onSubmit={(e) => {
          if (!window.confirm(t("deleteConfirm"))) e.preventDefault();
        }}
      >
        <button
          type="submit"
          className="rounded-lg border border-red-300 dark:border-red-800 px-4 py-2 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
        >
          {t("deleteButton")}
        </button>
      </form>
    </div>
  );
}
