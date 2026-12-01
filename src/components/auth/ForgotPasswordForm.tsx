"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { requestPasswordResetAction } from "@/app/(auth)/forgot-password/actions";
import { authInputClass, authPrimaryButtonClass } from "./styles";

export function ForgotPasswordForm() {
  const t = useTranslations("auth.forgot");
  const [state, action, isPending] = useActionState(requestPasswordResetAction, null);

  if (state && "sent" in state) {
    return <p className="text-sm text-gray-700 dark:text-gray-300">{t("sent")}</p>;
  }

  return (
    <form action={action} className="space-y-4">
      <p className="text-sm text-gray-500 dark:text-gray-400">{t("intro")}</p>
      {state && "error" in state && <p className="text-sm text-red-600 dark:text-red-400">{t(state.error)}</p>}
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
        Email
        <input type="email" name="email" required autoComplete="email" className={authInputClass} />
      </label>
      <button type="submit" disabled={isPending} className={authPrimaryButtonClass}>
        {isPending ? t("sending") : t("submit")}
      </button>
    </form>
  );
}
