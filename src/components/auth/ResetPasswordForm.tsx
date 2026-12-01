"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { resetPasswordAction } from "@/app/(auth)/forgot-password/actions";
import { authInputClass, authPrimaryButtonClass } from "./styles";

export function ResetPasswordForm({ token, email }: { token: string; email: string }) {
  const t = useTranslations("auth.reset");
  const [state, action, isPending] = useActionState(resetPasswordAction, null);

  if (state && "success" in state) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-gray-700 dark:text-gray-300">{t("done")}</p>
        <Link href="/login" className={`block text-center ${authPrimaryButtonClass}`}>{t("goToLogin")}</Link>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4">
      {state && "error" in state && <p className="text-sm text-red-600 dark:text-red-400">{t(state.error)}</p>}
      <input type="hidden" name="token" value={token} />
      {/* Lets password managers save the new password for the right account. */}
      <input type="email" name="username" value={email} autoComplete="username" readOnly hidden />
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
        {t("password")}
        <input type="password" name="password" required minLength={10} autoComplete="new-password" className={authInputClass} />
      </label>
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
        {t("confirmPassword")}
        <input type="password" name="confirmPassword" required minLength={10} autoComplete="new-password" className={authInputClass} />
      </label>
      <p className="text-xs text-gray-500 dark:text-gray-400">{t("hint")}</p>
      <button type="submit" disabled={isPending} className={authPrimaryButtonClass}>
        {isPending ? t("saving") : t("submit")}
      </button>
    </form>
  );
}
