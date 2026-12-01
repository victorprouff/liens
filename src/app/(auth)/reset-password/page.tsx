import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { peekPasswordResetToken } from "@/lib/password-reset";
import { AuthCard } from "@/components/auth/AuthCard";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.reset");
  // The token is in the URL: never send it to another site.
  return { title: t("title"), robots: { index: false, follow: false }, referrer: "no-referrer" };
}

/** Opened from the reset email. The token is only used up when the form is sent. */
export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const [{ token = "" }, t] = await Promise.all([searchParams, getTranslations("auth")]);
  const userId = await peekPasswordResetToken(token);
  const user = userId ? await db.user.findUnique({ where: { id: userId }, select: { email: true } }) : null;

  return (
    <AuthCard subtitle={t("reset.title")} backLabel={t("backToLogin")}>
      {user ? (
        <ResetPasswordForm token={token} email={user.email} />
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-red-600 dark:text-red-400">{t("reset.invalidToken")}</p>
          <Link href="/forgot-password" className="text-sm underline text-gray-700 dark:text-gray-300">{t("reset.askAgain")}</Link>
        </div>
      )}
    </AuthCard>
  );
}
