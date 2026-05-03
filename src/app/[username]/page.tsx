import { db } from "@/lib/db";
import { notFound } from "next/navigation";
import { getTheme } from "@/lib/themes";
import { ProfilePage } from "@/components/profile/ProfilePage";
import { getAudioInfo, fetchAudioThumb } from "@/lib/audio";
import { getTranslations } from "next-intl/server";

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

interface Props {
  params: Promise<{ username: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  const [user, t] = await Promise.all([
    db.user.findUnique({
      where: { username, isActive: true },
      select: { displayName: true, bio: true },
    }),
    getTranslations("meta"),
  ]);
  if (!user) return { title: t("notFound") };
  return {
    title: user.displayName ?? username,
    description: user.bio ?? undefined,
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
      links: {
        where: { enabled: true },
        orderBy: { position: "asc" },
        select: { id: true, type: true, title: true, url: true, showPreview: true, metadata: true, iconUrl: true },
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

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://liens.app";

  return <ProfilePage user={{ ...user, links }} theme={theme} isPremium={user.isPremium} appUrl={appUrl} />;
}
