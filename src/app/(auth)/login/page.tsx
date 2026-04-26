import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { MagicLinkForm } from "@/components/auth/MagicLinkForm";
import { CredentialsForm } from "@/components/auth/CredentialsForm";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("login") };
}

export default async function LoginPage() {
  const t = await getTranslations();

  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-sm space-y-8">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-gray-900">liens.app</h1>
          <p className="mt-2 text-gray-500">{t("auth.loginSubtitle")}</p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-8 space-y-6">
          <MagicLinkForm />

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-200" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="bg-white px-3 text-gray-400">{t("auth.or")}</span>
            </div>
          </div>

          <CredentialsForm />
        </div>

        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500">{t("auth.noAccount")}</p>
          <LanguageSwitcher />
        </div>
      </div>
    </main>
  );
}
