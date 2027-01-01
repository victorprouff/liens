import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { AuthCard } from "@/components/auth/AuthCard";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.forgot");
  return { title: t("title"), robots: { index: false, follow: false } };
}

export default async function ForgotPasswordPage() {
  const [session, t] = await Promise.all([auth(), getTranslations("auth")]);
  if (session) {
    // Signed in with no password yet (former magic link account): this is where they get one.
    const user = await db.user.findUnique({ where: { id: session.user.id }, select: { passwordHash: true } });
    if (user?.passwordHash) redirect("/dashboard/settings");
  }
  return (
    <AuthCard subtitle={t("forgot.title")} backLabel={t("backToLogin")}>
      <ForgotPasswordForm />
    </AuthCard>
  );
}
