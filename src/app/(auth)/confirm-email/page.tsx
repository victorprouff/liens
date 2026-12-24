import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { peekEmailChangeToken } from "@/lib/email-change";
import { AuthCard } from "@/components/auth/AuthCard";
import { authPrimaryButtonClass } from "@/components/auth/styles";
import { ConfirmEmailForm } from "@/components/auth/ConfirmEmailForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.confirmEmail");
  // The token is in the URL: never send it to another site.
  return { title: t("title"), robots: { index: false, follow: false }, referrer: "no-referrer" };
}

/**
 * Opened from the link sent to the new address. The change only happens when
 * the button is pressed, so a mail scanner that opens links can't trigger it.
 */
export default async function ConfirmEmailPage({ searchParams }: { searchParams: Promise<{ token?: string; done?: string }> }) {
  const [{ token = "", done }, t] = await Promise.all([searchParams, getTranslations("auth")]);
  if (done) {
    return (
      <AuthCard subtitle={t("confirmEmail.signupTitle")} backLabel={t("backToLogin")}>
        <div className="space-y-4">
          <p className="text-sm text-gray-700 dark:text-gray-300">{t("confirmEmail.signupDone")}</p>
          <Link href="/dashboard/start/done" className={`block text-center ${authPrimaryButtonClass}`}>{t("confirmEmail.signupNext")}</Link>
        </div>
      </AuthCard>
    );
  }
  const change = await peekEmailChangeToken(token);
  const user = change && (await db.user.findUnique({ where: { id: change.userId }, select: { email: true } }));
  // Sign-up: the link confirms the address the account already has.
  const signup = !!change && user?.email === change.email;

  return (
    <AuthCard subtitle={t(signup ? "confirmEmail.signupTitle" : "confirmEmail.title")} backLabel={t("backToLogin")}>
      {change ? (
        <ConfirmEmailForm token={token} email={change.email} signup={signup} />
      ) : (
        <p className="text-sm text-red-600 dark:text-red-400">{t("confirmEmail.invalidToken")}</p>
      )}
    </AuthCard>
  );
}
