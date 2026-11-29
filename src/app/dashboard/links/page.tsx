import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { LinksWithPreview } from "@/components/dashboard/LinksWithPreview";
import { getPremiumStatus } from "@/lib/premium";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getAppUrl } from "@/lib/app-url";
import { OnboardingChecklist, type OnboardingStep } from "@/components/dashboard/OnboardingChecklist";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("links") };
}

export default async function LinksPage() {
  const session = await auth();
  if (!session) redirect("/login");

  const [user, links, t, isPremium, hasVisit] = await Promise.all([
    db.user.findUnique({
      where: { id: session.user.id },
      select: { username: true, displayName: true, tagline: true, bio: true, avatarUrl: true, avatarSize: true, theme: true, customBgColor: true, customBgImage: true, customTextColor: true, customButtonColor: true, customButtonTextColor: true, customCss: true, onboardingDismissed: true },
    }),
    db.link.findMany({
      where: { userId: session.user.id },
      orderBy: { position: "asc" },
      include: { _count: { select: { clicks: true } } },
    }),
    getTranslations("links"),
    getPremiumStatus(session.user.id),
    db.pageView.findFirst({ where: { userId: session.user.id }, select: { id: true } }).then(Boolean),
  ]);

  if (!user) redirect("/login");

  const hasExampleLinks = links.some((l) => l.isExample);
  const appUrl = getAppUrl("http://localhost:3000");

  const { onboardingDismissed, ...profile } = user;
  const steps: OnboardingStep[] = [
    { key: "avatar", done: !!user.avatarUrl, href: "/dashboard/appearance" },
    { key: "profile", done: !!user.displayName && !!(user.bio || user.tagline), href: "/dashboard/appearance" },
    { key: "links", done: !hasExampleLinks && links.filter((l) => l.enabled && l.type === "link").length >= 2, href: "#add-block" },
    { key: "infos", done: links.some((l) => ["hours", "address", "socials", "contact"].includes(l.type)), href: "#add-block" },
    { key: "share", done: hasVisit, href: "/dashboard/share" },
  ];
  const showOnboarding = !onboardingDismissed && steps.some((s) => !s.done);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t("pageTitle")}</h1>
      {showOnboarding && <OnboardingChecklist steps={steps} />}
      <LinksWithPreview initialLinks={links} user={profile} appUrl={appUrl} initialHasExampleLinks={hasExampleLinks} isPremium={isPremium} />
    </div>
  );
}
