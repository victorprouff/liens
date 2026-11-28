import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import Link from "next/link";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { DarkModeToggle } from "@/components/dashboard/DarkModeToggle";
import { PremiumBanner } from "@/components/dashboard/PremiumBanner";
import { db } from "@/lib/db";
import { getTranslations } from "next-intl/server";
import { getProfileUrl } from "@/lib/utils";

const isMultiTenant = process.env.MULTI_TENANT === "true";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session) redirect("/login");

  const cookieStore = await cookies();
  const isDark = cookieStore.get("ADMIN_DARK")?.value === "1";

  const [user, t] = await Promise.all([
    db.user.findUnique({
      where: { id: session.user.id },
      select: { username: true, isAdmin: true, isPremium: true },
    }),
    getTranslations("nav"),
  ]);

  if (!user) redirect("/login");

  const showPremiumBanner = isMultiTenant && !user.isPremium;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      <header className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link href="/dashboard" className="shrink-0 font-semibold text-gray-900 dark:text-gray-100">
            liens.app
          </Link>
          <nav className="flex items-center gap-6 text-sm text-gray-600 dark:text-gray-400 min-w-0 ml-4 overflow-x-auto whitespace-nowrap scrollbar-hide">
            <Link href="/dashboard/links" className="hover:text-gray-900 dark:hover:text-gray-100">{t("links")}</Link>
            <Link href="/dashboard/appearance" className="hover:text-gray-900 dark:hover:text-gray-100">{t("appearance")}</Link>
            <Link href="/dashboard/analytics" className="hover:text-gray-900 dark:hover:text-gray-100">{t("analytics")}</Link>
            <Link href="/dashboard/share" className="hover:text-gray-900 dark:hover:text-gray-100">{t("share")}</Link>
            <Link
              href={getProfileUrl(user.username)}
              target="_blank"
              className="hover:text-gray-900 dark:hover:text-gray-100"
            >
              {t("viewPage")}
            </Link>
            <Link href="/dashboard/settings" className="hover:text-gray-900 dark:hover:text-gray-100">{t("settings")}</Link>
            <Link href="/dashboard/feedback" className="hover:text-gray-900 dark:hover:text-gray-100">{t("feedback")}</Link>
            {user.isAdmin && (
              <Link href="/dashboard/admin" className="hover:text-gray-900 dark:hover:text-gray-100">
                Admin
              </Link>
            )}
            <LanguageSwitcher />
            <DarkModeToggle isDark={isDark} />
            <SignOutButton />
          </nav>
        </div>
      </header>
      {showPremiumBanner && <PremiumBanner />}
      <main className="max-w-6xl mx-auto px-4 py-8">{children}</main>
    </div>
  );
}
