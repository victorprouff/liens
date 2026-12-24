import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { auth } from "@/lib/auth";
import { formStamp } from "@/lib/form-guard";
import { isRegistrationOpen } from "@/lib/registration";
import { Logo } from "@/components/Logo";
import { RegisterForm } from "./_components/RegisterForm";
import { MarketingAnalytics } from "@/components/site/MarketingAnalytics";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("register"), robots: { index: false, follow: false } };
}

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ username?: string }> }) {
  const [session, registrationOpen, t, params] = await Promise.all([
    auth(),
    isRegistrationOpen(),
    getTranslations("auth.register"),
    searchParams,
  ]);
  if (session) redirect("/dashboard");
  if (!registrationOpen) redirect("/login");

  const defaultUsername = params.username?.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 30) ?? "";

  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950 px-4">
      <div className="w-full max-w-sm space-y-8">
        <div className="flex flex-col items-center gap-3">
          <Logo size={52} textClassName="text-3xl font-bold text-gray-900 dark:text-gray-100" />
          <p className="text-gray-500 dark:text-gray-400">{t("subtitle")}</p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-8">
          <RegisterForm defaultUsername={defaultUsername} stamp={formStamp()} />
        </div>
      </div>
      <MarketingAnalytics />
    </main>
  );
}
