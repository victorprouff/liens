import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAppUrl } from "@/lib/app-url";
import { getTheme } from "@/lib/themes";
import { ProfilePage } from "@/components/profile/ProfilePage";
import { DemoBanner } from "@/components/profile/DemoBanner";
import { DEMO_SLUGS, getDemoProfile } from "@/lib/demo-profiles";

interface Props {
  params: Promise<{ slug: string }>;
}

// Dates of the examples (concerts, closures) are relative to today.
export const revalidate = 86400;

export function generateStaticParams() {
  return DEMO_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const profile = getDemoProfile(slug);
  if (!profile) return {};
  // Fictitious businesses: kept out of search results.
  return { title: profile.displayName, robots: { index: false, follow: true } };
}

/** Example page of the landing, rendered by the real public page from static data. */
export default async function DemoPage({ params }: Props) {
  const { slug } = await params;
  const profile = getDemoProfile(slug);
  if (!profile) notFound();

  const appUrl = getAppUrl();
  const user = {
    username: profile.slug,
    displayName: profile.displayName,
    tagline: profile.tagline,
    bio: profile.bio,
    avatarUrl: profile.avatarUrl,
    avatarSize: profile.avatarSize,
    theme: profile.theme,
    showBranding: true,
    links: profile.links,
  };

  return (
    <>
      <DemoBanner premium={profile.premium} />
      <ProfilePage
        user={user}
        theme={getTheme(profile.theme)}
        isPremium={profile.premium}
        appUrl={appUrl}
        profileUrl={`${appUrl}/exemples/${profile.slug}`}
        pageStyle={profile.pageStyle}
        demo
      />
    </>
  );
}
