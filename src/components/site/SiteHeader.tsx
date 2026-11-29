import Link from "next/link";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { DarkModeToggle } from "@/components/dashboard/DarkModeToggle";
import { Logo } from "@/components/Logo";

/** Header shared by the public marketing pages (home, premium, legal). */
export async function SiteHeader() {
  const [t, cookieStore] = await Promise.all([getTranslations("home"), cookies()]);
  const isDark = cookieStore.get("ADMIN_DARK")?.value === "1";

  return (
    <header className="border-b border-gray-100 dark:border-gray-800">
      <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
        <Link href="/" aria-label="liens.app">
          <Logo size={28} textClassName="text-gray-900 dark:text-gray-100" />
        </Link>
        <div className="flex items-center gap-4">
          <LanguageSwitcher />
          <DarkModeToggle isDark={isDark} />
          <Link href="/premium" className="text-sm text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100 transition-colors hidden sm:block">
            {t("nav.premium")}
          </Link>
          <Link href="/login" className="text-sm text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100 transition-colors hidden sm:block">
            {t("nav.login")}
          </Link>
          <Link href="/register" data-umami-event="cta-register" data-umami-event-location="header" className="rounded-lg bg-gray-900 dark:bg-white px-4 py-2 text-sm font-medium text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-gray-100 transition-colors">
            {t("nav.register")}
          </Link>
        </div>
      </div>
    </header>
  );
}
