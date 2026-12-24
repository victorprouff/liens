import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { peekEmailChangeToken } from "@/lib/email-change";
import { AuthCard } from "@/components/auth/AuthCard";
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
export default async function ConfirmEmailPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const [{ token = "" }, t] = await Promise.all([searchParams, getTranslations("auth")]);
  const change = await peekEmailChangeToken(token);

  return (
    <AuthCard subtitle={t("confirmEmail.title")} backLabel={t("backToLogin")}>
      {change ? (
        <ConfirmEmailForm token={token} email={change.email} />
      ) : (
        <p className="text-sm text-red-600 dark:text-red-400">{t("confirmEmail.invalidToken")}</p>
      )}
    </AuthCard>
  );
}
