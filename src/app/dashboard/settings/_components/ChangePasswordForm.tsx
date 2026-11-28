"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { changePasswordAction } from "../actions";

const inputClass =
  "mt-1 block w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm focus:border-gray-900 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-900 dark:focus:ring-gray-400";

export function ChangePasswordForm({ hasPassword }: { hasPassword: boolean }) {
  const t = useTranslations("settings");
  const [state, action, isPending] = useActionState(changePasswordAction, null);

  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-6 space-y-5">
      <div>
        <h2 className="font-semibold text-gray-900 dark:text-gray-100">{t("passwordTitle")}</h2>
        {!hasPassword && (
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{t("passwordNoPasswordHint")}</p>
        )}
      </div>

      {state && "success" in state && (
        <p className="text-sm text-green-600 dark:text-green-400">{t(state.success)}</p>
      )}
      {state && "error" in state && (
        <p className="text-sm text-red-600 dark:text-red-400">{t(state.error)}</p>
      )}

      <form action={action} className="space-y-4">
        {hasPassword && (
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
            {t("currentPassword")}
            <input
              type="password"
              name="currentPassword"
              required
              autoComplete="current-password"
              className={inputClass}
            />
          </label>
        )}

        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
          {t("newPassword")}
          <input
            type="password"
            name="newPassword"
            required
            minLength={10}
            autoComplete="new-password"
            className={inputClass}
          />
        </label>

        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
          {t("confirmNewPassword")}
          <input
            type="password"
            name="confirmPassword"
            required
            minLength={10}
            autoComplete="new-password"
            className={inputClass}
          />
        </label>

        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg bg-gray-900 dark:bg-white px-4 py-2 text-sm font-medium text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-gray-100 disabled:opacity-50 transition-colors"
        >
          {isPending ? t("saving") : hasPassword ? t("passwordSubmit") : t("passwordSetSubmit")}
        </button>
      </form>
    </div>
  );
}
