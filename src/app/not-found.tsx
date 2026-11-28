import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { auth } from "@/lib/auth";
import { Logo } from "@/components/Logo";
import Link from "next/link";
import { getAppUrl } from "@/lib/app-url";

export const metadata: Metadata = {
  title: "Page introuvable",
  robots: { index: false, follow: false },
};

const appUrl = getAppUrl("http://localhost:3000");

export default async function NotFound() {
  const [session, t] = await Promise.all([auth(), getTranslations("notFound")]);

  const href = session ? `${appUrl}/dashboard` : appUrl;

  return (
    <main className="min-h-screen flex items-center justify-center px-4 bg-white dark:bg-gray-950">
      <div className="w-full max-w-sm space-y-8 text-center">
        <div className="flex justify-center">
          <Logo size={48} showText={false} />
        </div>

        <div className="space-y-3">
          <p className="text-8xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
            404
          </p>
          <p className="text-lg font-medium text-gray-900 dark:text-gray-100">
            {t("title")}
          </p>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {t("joke")}
          </p>
        </div>

        <Link
          href={href}
          className="inline-flex items-center justify-center w-full rounded-xl bg-gray-900 dark:bg-white px-4 py-2.5 text-sm font-medium text-white dark:text-gray-900 transition-colors hover:bg-gray-700 dark:hover:bg-gray-100"
        >
          {session ? t("back_dashboard") : t("back_home")}
        </Link>
      </div>
    </main>
  );
}
