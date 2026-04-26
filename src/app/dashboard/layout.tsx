import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { db } from "@/lib/db";
import { getTranslations } from "next-intl/server";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session) redirect("/login");

  const [user, t] = await Promise.all([
    db.user.findUnique({
      where: { id: session.user.id },
      select: { username: true },
    }),
    getTranslations("nav"),
  ]);

  if (!user) redirect("/login");

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link href="/dashboard" className="font-semibold text-gray-900">
            liens.app
          </Link>
          <nav className="flex items-center gap-6 text-sm text-gray-600">
            <Link href="/dashboard/links" className="hover:text-gray-900">{t("links")}</Link>
            <Link href="/dashboard/appearance" className="hover:text-gray-900">{t("appearance")}</Link>
            <Link href="/dashboard/analytics" className="hover:text-gray-900">{t("analytics")}</Link>
            <Link
              href={`/${user.username}`}
              target="_blank"
              className="hover:text-gray-900"
            >
              {t("viewPage")}
            </Link>
            <LanguageSwitcher />
            <SignOutButton />
          </nav>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-4 py-8">{children}</main>
    </div>
  );
}
