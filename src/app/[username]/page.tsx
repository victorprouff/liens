import { db } from "@/lib/db";
import { notFound } from "next/navigation";
import { getTheme, buildCustomThemeCSS, type CustomThemeData } from "@/lib/themes";

import { ProfilePage } from "@/components/profile/ProfilePage";
import { getAudioInfo, fetchAudioThumb } from "@/lib/audio";
import { getTranslations } from "next-intl/server";
import { getProfileUrl } from "@/lib/utils";
import { buildProfileStructuredData, toJsonLd } from "@/lib/structured-data";

async function resolveShortLink(url: string): Promise<string> {
  try {
    const res = await fetch(url, { method: "HEAD", redirect: "follow" });
    return res.url !== url ? res.url : url;
  } catch {
    return url;
  }
}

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

const SHORT_LINK_PATTERN = /link\.deezer\.com|spotify\.link/;
import type { Metadata } from "next";
import { getAppUrl } from "@/lib/app-url";

interface Props {
  params: Promise<{ username: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  const [user, t] = await Promise.all([
    db.user.findUnique({
      where: { username, isActive: true },
      select: { displayName: true, tagline: true, bio: true },
    }),
    getTranslations("meta"),
  ]);
  if (!user) return { title: t("notFound") };

  const title = user.displayName ?? username;
  const description = previewDescription(user.tagline, user.bio);
  const profileUrl = getProfileUrl(username);

  // The preview image comes from ./opengraph-image.tsx (name, photo, theme colours).
  return {
    title,
    description,
    openGraph: { title, description, url: profileUrl, type: "profile" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function UserPage({ params }: Props) {
  const { username } = await params;

  const user = await db.user.findUnique({
    where: { username, isActive: true },
    select: {
      username: true,
      displayName: true,
      tagline: true,
      bio: true,
      avatarUrl: true,
      avatarSize: true,
      theme: true,
      isPremium: true,
      customBgColor: true,
      customBgImage: true,
      customTextColor: true,
      customButtonColor: true,
      customButtonTextColor: true,
      customCss: true,
      links: {
        where: {
          enabled: true,
          AND: [
            { OR: [{ startsAt: null }, { startsAt: { lte: new Date() } }] },
            { OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }] },
          ],
        },
        orderBy: { position: "asc" },
        select: { id: true, type: true, title: true, url: true, showPreview: true, metadata: true, iconUrl: true, isExample: true },
      },
    },
  });

  if (!user) notFound();

  const links = await Promise.all(
    user.links.map(async (link) => {
      if (!link.showPreview || !link.url) return { ...link, audioThumb: null, audioEmbedUrl: null };

      const resolvedUrl = SHORT_LINK_PATTERN.test(link.url)
        ? await resolveShortLink(link.url)
        : link.url;

      const audioInfo = getAudioInfo(resolvedUrl);
      if (!audioInfo) return { ...link, audioThumb: null, audioEmbedUrl: null };

      const audioThumb = await fetchAudioThumb(resolvedUrl, audioInfo);
      return {
        ...link,
        audioThumb,
        audioEmbedUrl: audioInfo.provider !== "qobuz" && audioInfo.embedUrl
          ? audioInfo.embedUrl
          : null,
      };
    })
  );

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

  const structuredDataJson = toJsonLd(buildProfileStructuredData(user, getProfileUrl(user.username), appUrl));

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structuredDataJson }} />
      {userCss && <style dangerouslySetInnerHTML={{ __html: userCss }} />}
      <ProfilePage user={{ ...user, links }} theme={theme} isPremium={user.isPremium} appUrl={appUrl} profileUrl={getProfileUrl(user.username)} customTheme={customTheme} />
    </>
  );
}
