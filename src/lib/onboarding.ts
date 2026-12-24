import { db } from "@/lib/db";
import { isExampleBlock } from "@/lib/example-blocks";
import { asksContact, isPagePurpose } from "@/lib/guided-start";

export type OnboardingStepKey = "avatar" | "profile" | "links" | "infos" | "share";

export interface OnboardingStep {
  key: OnboardingStepKey;
  done: boolean;
  href: string;
}

/**
 * "Get started" steps for a user, or null when the checklist is hidden
 * (dismissed, or every step done).
 */
export async function getOnboardingSteps(userId: string): Promise<OnboardingStep[] | null> {
  const [user, allLinks, hasVisit] = await Promise.all([
    db.user.findUnique({
      where: { id: userId },
      select: { avatarUrl: true, displayName: true, bio: true, tagline: true, onboardingDismissed: true, pagePurpose: true },
    }),
    db.link.findMany({ where: { userId }, select: { type: true, title: true, url: true, metadata: true, enabled: true, isExample: true } }),
    db.pageView.findFirst({ where: { userId }, select: { id: true } }).then(Boolean),
  ]);
  if (!user || user.onboardingDismissed) return null;
  const links = allLinks.filter((l) => !isExampleBlock(l));
  // Opening hours, address… only matter to a business or an association.
  const needsInfos = !isPagePurpose(user.pagePurpose) || asksContact(user.pagePurpose);

  const steps: OnboardingStep[] = [
    { key: "avatar", done: !!user.avatarUrl, href: "/dashboard/appearance" },
    { key: "profile", done: !!user.displayName && !!(user.bio || user.tagline), href: "/dashboard/appearance" },
    {
      key: "links",
      done: links.filter((l) => l.enabled && l.type === "link").length >= 2,
      href: "/dashboard/links#add-block",
    },
    ...(needsInfos ? [{ key: "infos" as const, done: links.some((l) => ["hours", "address", "socials", "contact", "booking", "review"].includes(l.type)), href: "/dashboard/links#add-block" }] : []),
    { key: "share", done: hasVisit, href: "/dashboard/share" },
  ];
  return steps.some((s) => !s.done) ? steps : null;
}
