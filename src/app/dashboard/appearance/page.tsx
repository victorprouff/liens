import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { AppearanceForm } from "@/components/dashboard/AppearanceForm";
import { getPremiumStatus } from "@/lib/premium";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getAppUrl } from "@/lib/app-url";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("appearance") };
}

export default async function AppearancePage() {
  const session = await auth();
  if (!session) redirect("/login");

  const [user, links, t, isPremium] = await Promise.all([
    db.user.findUnique({
      where: { id: session.user.id },
      select: { username: true, displayName: true, tagline: true, bio: true, avatarUrl: true, avatarSize: true, avatarZoom: true, avatarPosX: true, avatarPosY: true, theme: true, customBgColor: true, customBgImage: true, customTextColor: true, customButtonColor: true, customButtonTextColor: true, customCss: true, showBranding: true, buttonShape: true, buttonShadow: true, fontFamily: true },
    }),
    db.link.findMany({
      where: { userId: session.user.id, enabled: true },
      orderBy: { position: "asc" },
      select: { id: true, type: true, title: true, url: true, showPreview: true, metadata: true },
    }),
    getTranslations("appearance"),
    getPremiumStatus(session.user.id),
  ]);

  if (!user) redirect("/login");

  const appUrl = getAppUrl("http://localhost:3000");
  const bioMaxLength = Number(process.env.BIO_MAX_LENGTH ?? 600);
  const isMultiTenant = process.env.MULTI_TENANT === "true";

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t("pageTitle")}</h1>
      <AppearanceForm user={user} links={links} appUrl={appUrl} bioMaxLength={bioMaxLength} isMultiTenant={isMultiTenant} isPremium={isPremium} />
    </div>
  );
}
