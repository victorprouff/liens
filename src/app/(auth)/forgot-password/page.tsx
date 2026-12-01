import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { auth } from "@/lib/auth";
import { AuthCard } from "@/components/auth/AuthCard";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.forgot");
  return { title: t("title"), robots: { index: false, follow: false } };
}

export default async function ForgotPasswordPage() {
  const [session, t] = await Promise.all([auth(), getTranslations("auth")]);
  if (session) redirect("/dashboard/settings");
  return (
    <AuthCard subtitle={t("forgot.title")} backLabel={t("backToLogin")}>
      <ForgotPasswordForm />
    </AuthCard>
  );
}
