"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { confirmEmailChangeAction } from "@/app/(auth)/confirm-email/actions";
import { authPrimaryButtonClass } from "./styles";

export function ConfirmEmailForm({ token, email, signup }: { token: string; email: string; signup: boolean }) {
  const t = useTranslations("auth.confirmEmail");
  const [state, action, isPending] = useActionState(confirmEmailChangeAction, null);

  if (state && "success" in state) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-gray-700 dark:text-gray-300">{t("done", { email: state.email })}</p>
        <Link href="/dashboard/settings" className={`block text-center ${authPrimaryButtonClass}`}>{t("goToSettings")}</Link>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4">
      {state && "error" in state && <p className="text-sm text-red-600 dark:text-red-400">{t(state.error)}</p>}
      <input type="hidden" name="token" value={token} />
      <p className="text-sm text-gray-700 dark:text-gray-300">{t(signup ? "signupIntro" : "intro", { email })}</p>
      <button type="submit" disabled={isPending} className={authPrimaryButtonClass}>
        {isPending ? t("saving") : t("submit")}
      </button>
    </form>
  );
}
