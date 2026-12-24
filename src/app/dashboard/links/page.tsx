import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { LinksWithPreview } from "@/components/dashboard/LinksWithPreview";
import { getPremiumStatus } from "@/lib/premium";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { isExampleBlock } from "@/lib/example-blocks";
import { getAppUrl } from "@/lib/app-url";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("links") };
}

export default async function LinksPage() {
  const session = await auth();
  if (!session) redirect("/login");

  const [user, links, t, isPremium] = await Promise.all([
    db.user.findUnique({
      where: { id: session.user.id },
      select: { username: true, displayName: true, tagline: true, bio: true, avatarUrl: true, avatarSize: true, avatarZoom: true, avatarPosX: true, avatarPosY: true, theme: true, customBgColor: true, customBgImage: true, customTextColor: true, customButtonColor: true, customButtonTextColor: true, customCss: true, buttonShape: true, buttonShadow: true, fontFamily: true },
    }),
    db.link.findMany({
      where: { userId: session.user.id },
      orderBy: { position: "asc" },
      include: { _count: { select: { clicks: true } } },
    }),
    getTranslations("links"),
    getPremiumStatus(session.user.id),
  ]);

  if (!user) redirect("/login");

  const hasExampleLinks = links.some(isExampleBlock);
  const appUrl = getAppUrl("http://localhost:3000");

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t("pageTitle")}</h1>
      <LinksWithPreview initialLinks={links} user={user} appUrl={appUrl} initialHasExampleLinks={hasExampleLinks} isPremium={isPremium} />
    </div>
  );
}
