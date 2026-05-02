"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { changeEmailAction } from "../actions";

const inputClass =
  "mt-1 block w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm focus:border-gray-900 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-900 dark:focus:ring-gray-400";

export function ChangeEmailForm({
  currentEmail,
  hasPassword,
}: {
  currentEmail: string;
  hasPassword: boolean;
}) {
  const t = useTranslations("settings");
  const [state, action, isPending] = useActionState(changeEmailAction, null);

  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-6 space-y-5">
      <h2 className="font-semibold text-gray-900 dark:text-gray-100">{t("emailTitle")}</h2>

      {state && "success" in state && (
        <p className="text-sm text-green-600 dark:text-green-400">{t(state.success)}</p>
      )}
      {state && "error" in state && (
        <p className="text-sm text-red-600 dark:text-red-400">{t(state.error)}</p>
      )}

      <form action={action} className="space-y-4">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
          {t("emailCurrent")}
          <input
            type="text"
            value={currentEmail}
            disabled
            className={`${inputClass} opacity-50 cursor-not-allowed`}
          />
        </label>

        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
          {t("emailNew")}
          <input
            type="email"
            name="email"
            required
            autoComplete="email"
            className={inputClass}
          />
        </label>

        {hasPassword && (
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
            {t("passwordConfirm")}
            <input
              type="password"
              name="password"
              required
              autoComplete="current-password"
              className={inputClass}
            />
          </label>
        )}

        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg bg-gray-900 dark:bg-white px-4 py-2 text-sm font-medium text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-gray-100 disabled:opacity-50 transition-colors"
        >
          {isPending ? t("saving") : t("emailSubmit")}
        </button>
      </form>
    </div>
  );
}
