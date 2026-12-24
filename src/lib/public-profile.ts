import { cache } from "react";
import { unstable_cache, revalidateTag } from "next/cache";
import { safeFetch } from "@/lib/safe-fetch";
import { db } from "@/lib/db";
import { getAudioInfo, fetchAudioThumb } from "@/lib/audio";
import { ONLINE_ACCOUNT } from "@/lib/email-check";
import { isHiddenFromVisitors } from "@/lib/example-blocks";
import { PREMIUM_THEME_IDS, type ThemeId } from "@/lib/themes";

/**
 * Data of a public page, cached between visits.
 *
 * Every visit used to run ~6 SQL queries (metadata + page, each with its own
 * user and domain lookups) and, for Deezer/Spotify short links, an outbound
 * HTTP request. The page data is now cached per username and dropped as soon
 * as the owner changes anything (see revalidateProfile). Scheduled links are
 * all cached and filtered at render time, so they still appear and disappear
 * on time.
 */

const isMultiTenant = process.env.MULTI_TENANT === "true";

/** Safety net: even without an explicit invalidation, data is at most 1 h old. */
const MAX_AGE_SECONDS = 3600;

const SHORT_LINK_HOSTS = new Set(["link.deezer.com", "spotify.link"]);

function isShortLink(url: string): boolean {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === "https:" && SHORT_LINK_HOSTS.has(hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function profileTag(username: string): string {
  return `profile:${username}`;
}

/**
 * Follows a Deezer/Spotify short link to the real album/track URL. Only
 * these two hosts are ever requested, and each redirect goes through
 * safeFetch (no request to the server itself or the internal network).
 */
async function resolveShortLink(url: string): Promise<string> {
  let current = url;
  for (let hop = 0; hop < 5; hop++) {
    const res = await safeFetch(current, { method: "HEAD", signal: AbortSignal.timeout(3000) });
    if (!res) return url;
    const location = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
    if (!location) return current;
    try {
      const next = new URL(location, current);
      if (next.protocol !== "https:") return current;
      current = next.toString();
    } catch {
      return current;
    }
  }
  return current;
}

async function loadProfile(username: string) {
  const user = await db.user.findUnique({
    where: { username, ...ONLINE_ACCOUNT },
    select: {
      id: true,
      username: true,
      displayName: true,
      tagline: true,
      bio: true,
      avatarUrl: true,
      avatarSize: true,
      avatarZoom: true,
      avatarPosX: true,
      avatarPosY: true,
      theme: true,
      isPremium: true,
      showBranding: true,
      buttonShape: true,
      buttonShadow: true,
      fontFamily: true,
      customBgColor: true,
      customBgImage: true,
      customTextColor: true,
      customButtonColor: true,
      customButtonTextColor: true,
      customCss: true,
      legalNotice: true,
      links: {
        where: { enabled: true },
        orderBy: { position: "asc" },
        select: { id: true, type: true, title: true, url: true, showPreview: true, metadata: true, iconUrl: true, isExample: true, startsAt: true, endsAt: true },
      },
    },
  });
  if (!user) return null;

  const links = await Promise.all(
    user.links.filter((l) => !isHiddenFromVisitors(l)).map(async ({ startsAt, endsAt, ...link }) => {
      // Dates are kept as timestamps: the cache stores JSON.
      const base = { ...link, startsAt: startsAt?.getTime() ?? null, endsAt: endsAt?.getTime() ?? null, audioThumb: null as string | null, audioEmbedUrl: null as string | null };
      if (!link.showPreview || !link.url) return base;

      const resolvedUrl = isShortLink(link.url) ? await resolveShortLink(link.url) : link.url;
      const audioInfo = getAudioInfo(resolvedUrl);
      if (!audioInfo) return base;

      return {
        ...base,
        audioThumb: await fetchAudioThumb(resolvedUrl, audioInfo),
        audioEmbedUrl: audioInfo.provider !== "qobuz" && audioInfo.embedUrl ? audioInfo.embedUrl : null,
      };
    })
  );

  // Self-hosted instances have every feature (same rule as getPremiumStatus).
  const isPremium = !isMultiTenant || user.isPremium;
  // A Premium theme (custom colours and CSS included) only shows on a Premium page,
  // however it was stored (lapsed subscription, imported backup…).
  const theme = isPremium || !PREMIUM_THEME_IDS.has(user.theme as ThemeId) ? user.theme : "default";
  return { ...user, theme, isPremium, links };
}

export type PublicProfileData = NonNullable<Awaited<ReturnType<typeof loadProfile>>>;

/**
 * Public page data of an active account, or null. Deduplicated within a
 * request (metadata + page) and cached across requests.
 */
export const getPublicProfile = cache((username: string): Promise<PublicProfileData | null> =>
  unstable_cache(() => loadProfile(username), ["public-profile", username], {
    tags: [profileTag(username)],
    revalidate: MAX_AGE_SECONDS,
  })()
);

/** Links that are visible right now (scheduled links outside their window are hidden). */
export function visibleLinks<L extends { startsAt: number | null; endsAt: number | null }>(links: L[], now = Date.now()): L[] {
  return links.filter((l) => (l.startsAt === null || l.startsAt <= now) && (l.endsAt === null || l.endsAt > now));
}

/** Drops the cached page of these usernames immediately (next visit reads the database). */
export function revalidateProfile(...usernames: (string | null | undefined)[]): void {
  for (const username of new Set(usernames)) {
    if (!username) continue;
    try {
      revalidateTag(profileTag(username), { expire: 0 });
    } catch {
      // Outside a request (scripts): nothing is cached there anyway.
    }
  }
}

/** Same as revalidateProfile, from a user id. */
export async function revalidateProfileOf(userId: string): Promise<void> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { username: true } });
  revalidateProfile(user?.username);
}
