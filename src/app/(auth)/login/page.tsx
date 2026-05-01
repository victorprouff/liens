import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { MagicLinkForm } from "@/components/auth/MagicLinkForm";
import { CredentialsForm } from "@/components/auth/CredentialsForm";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Logo } from "@/components/Logo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("login") };
}

export default async function LoginPage() {
  const t = await getTranslations();

  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950 px-4">
      <div className="w-full max-w-sm space-y-8">
        <div className="flex flex-col items-center gap-3">
          <Logo size={52} textClassName="text-3xl font-bold text-gray-900 dark:text-gray-100" />
          <p className="text-gray-500 dark:text-gray-400">{t("auth.loginSubtitle")}</p>
        </div>

        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-8 space-y-6">
          <MagicLinkForm />

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-200 dark:border-gray-700" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="bg-white dark:bg-gray-900 px-3 text-gray-400 dark:text-gray-500">{t("auth.or")}</span>
            </div>
          </div>

          <CredentialsForm />
        </div>

        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500 dark:text-gray-400">{t("auth.noAccount")}</p>
          <LanguageSwitcher />
        </div>
      </div>
    </main>
  );
}
