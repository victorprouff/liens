import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { showSubscriptionSettings } from "./_lib";
import { SettingsNav } from "./_components/SettingsNav";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("settings") };
}

/** Settings shell: a side menu (a row of tabs on mobile) and the current section. */
export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session) redirect("/login");

  const [user, t, tNav] = await Promise.all([
    db.user.findUnique({ where: { id: session.user.id }, select: { isAdmin: true, paddleSubscriptionId: true } }),
    getTranslations("settings"),
    getTranslations("nav"),
  ]);
  if (!user) redirect("/login");

  const items = [
    { href: "/dashboard/settings", label: t("navAccount"), icon: "account" as const },
    ...(showSubscriptionSettings(user)
      ? [{ href: "/dashboard/settings/subscription", label: t("navSubscription"), icon: "subscription" as const }]
      : []),
    { href: "/dashboard/settings/legal", label: t("navLegal"), icon: "legal" as const },
    { href: "/dashboard/settings/api", label: t("navApi"), icon: "api" as const },
    { href: "/dashboard/settings/data", label: t("navData"), icon: "data" as const },
  ];

  return (
    <div className="max-w-5xl">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{tNav("settings")}</h1>
      <div className="mt-6 flex flex-col gap-6 md:flex-row md:gap-10">
        <SettingsNav items={items} />
        <div className="min-w-0 flex-1 max-w-2xl space-y-6">{children}</div>
      </div>
    </div>
  );
}
