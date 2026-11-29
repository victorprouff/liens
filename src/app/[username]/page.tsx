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
      select: { displayName: true, bio: true, avatarUrl: true },
    }),
    getTranslations("meta"),
  ]);
  if (!user) return { title: t("notFound") };

  const title = user.displayName ?? username;
  const description = user.bio ?? undefined;
  const profileUrl = getProfileUrl(username);

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: profileUrl,
      type: "profile",
      ...(user.avatarUrl ? { images: [{ url: user.avatarUrl }] } : {}),
    },
    twitter: {
      card: user.avatarUrl ? "summary_large_image" : "summary",
      title,
      description,
      ...(user.avatarUrl ? { images: [user.avatarUrl] } : {}),
    },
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
      <ProfilePage user={{ ...user, links }} theme={theme} isPremium={user.isPremium} appUrl={appUrl} customTheme={customTheme} />
    </>
  );
}
