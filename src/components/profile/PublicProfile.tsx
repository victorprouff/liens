import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getAppUrl } from "@/lib/app-url";
import { getTheme, buildCustomThemeCSS, type CustomThemeData } from "@/lib/themes";

import { ProfilePage } from "@/components/profile/ProfilePage";
import { getPublicProfile, visibleLinks } from "@/lib/public-profile";
import { parsePageStyle, DEFAULT_PAGE_STYLE } from "@/lib/page-style";
import { getTranslations } from "next-intl/server";
import { buildProfileStructuredData, toJsonLd } from "@/lib/structured-data";

/** Tagline + bio as plain text (the bio is Markdown), for link previews. */
function previewDescription(tagline: string | null, bio: string | null): string | undefined {
  const plainBio = (bio ?? "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^-{3,}$/gm, " ")
    .replace(/[*_`#>~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const text = [tagline?.trim(), plainBio].filter(Boolean).join(" · ");
  if (!text) return undefined;
  return text.length > 200 ? `${text.slice(0, 199)}…` : text;
}

interface ProfileOptions {
  /** Public address of the page (custom domain or username.liens.app). */
  profileUrl: string;
  /** Custom domains drop the " | liens.app" title suffix. */
  absoluteTitle?: boolean;
  /** Absolute URL of the preview image, when the page isn't served under /[username]. */
  ogImageUrl?: string;
}

export async function buildProfileMetadata(username: string, opts: ProfileOptions): Promise<Metadata> {
  const [user, t] = await Promise.all([getPublicProfile(username), getTranslations("meta")]);
  if (!user) return { title: t("notFound") };

  const title = user.displayName ?? username;
  const description = previewDescription(user.tagline, user.bio);
  const images = opts.ogImageUrl ? [{ url: opts.ogImageUrl, width: 1200, height: 630 }] : undefined;

  // Without ogImageUrl, the preview image comes from app/[username]/opengraph-image.tsx.
  return {
    title: opts.absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: opts.profileUrl },
    openGraph: { title, description, url: opts.profileUrl, type: "profile", ...(images && { images }) },
    twitter: { card: "summary_large_image", title, description, ...(images && { images }) },
  };
}

/** The public page of a user, shared by liens.app/username and custom domains. */
export async function PublicProfile({ username, profileUrl }: { username: string; profileUrl: string }) {
  const profile = await getPublicProfile(username);
  if (!profile) notFound();

  const user = { ...profile, links: visibleLinks(profile.links) };

  const theme = getTheme(user.theme);

  const appUrl = getAppUrl();

  const customTheme: CustomThemeData | undefined = user.theme === "custom" ? {
    bgColor: user.customBgColor,
    bgImage: user.customBgImage,
    textColor: user.customTextColor,
    buttonColor: user.customButtonColor,
    buttonTextColor: user.customButtonTextColor,
    css: user.customCss,
  } : undefined;

  const userCss = customTheme ? buildCustomThemeCSS(customTheme) : "";

  const structuredDataJson = toJsonLd(buildProfileStructuredData(user, profileUrl, appUrl));

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structuredDataJson }} />
      {userCss && <style dangerouslySetInnerHTML={{ __html: userCss }} />}
      <ProfilePage user={user} theme={theme} isPremium={user.isPremium} appUrl={appUrl} profileUrl={profileUrl} customTheme={customTheme} pageStyle={user.isPremium ? parsePageStyle(user) : DEFAULT_PAGE_STYLE} />
    </>
  );
}
