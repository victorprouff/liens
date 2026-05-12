import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { auth } from "@/lib/auth";
import { isRegistrationOpen } from "@/lib/registration";
import { MagicLinkForm } from "@/components/auth/MagicLinkForm";
import { CredentialsForm } from "@/components/auth/CredentialsForm";
import Link from "next/link";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Logo } from "@/components/Logo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("login"), robots: { index: false, follow: false } };
}

function errorKey(error?: string): string | null {
  if (!error) return null;
  if (error === "AccessDenied") return "auth.errorAccessDenied";
  if (error === "Verification") return "auth.errorVerification";
  return "auth.errorDefault";
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const [session, params, t, registrationOpen] = await Promise.all([
    auth(),
    searchParams,
    getTranslations(),
    isRegistrationOpen(),
  ]);

  if (session) redirect("/dashboard");

  const key = errorKey(params.error);

  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950 px-4">
      <div className="w-full max-w-sm space-y-8">
        <div className="flex flex-col items-center gap-3">
          <Logo size={52} textClassName="text-3xl font-bold text-gray-900 dark:text-gray-100" />
          {key ? (
            <p className="text-sm text-red-600 dark:text-red-400 text-center">{t(key)}</p>
          ) : (
            <p className="text-gray-500 dark:text-gray-400">{t("auth.loginSubtitle")}</p>
          )}
        </div>

        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-8 space-y-6">
          <CredentialsForm />

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-200 dark:border-gray-700" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="bg-white dark:bg-gray-900 px-3 text-gray-400 dark:text-gray-500">{t("auth.or")}</span>
            </div>
          </div>

          <MagicLinkForm />
        </div>

        <div className="flex items-center justify-between">
          {registrationOpen ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {t("auth.noAccount")}{" "}
              <Link href="/register" className="underline hover:text-gray-900 dark:hover:text-gray-100 transition-colors">
                {t("auth.registerLink")}
              </Link>
            </p>
          ) : (
            <span />
          )}
          <LanguageSwitcher />
        </div>
      </div>
    </main>
  );
}
