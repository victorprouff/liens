/**
 * Where a visit of a public page comes from. Pure function, easy to test.
 *
 * Order matters: the explicit `?src=qr` marker (put in the QR code by the Share
 * page) wins, then in-app browsers (Instagram, TikTok… often send no referrer),
 * then the referrer's domain.
 */

export const VISIT_SOURCES = [
  "qr", "instagram", "facebook", "tiktok", "x", "linkedin", "youtube",
  "snapchat", "google", "search", "email", "direct", "other",
] as const;
export type VisitSource = (typeof VISIT_SOURCES)[number];

const IN_APP: [RegExp, VisitSource][] = [
  [/Instagram/i, "instagram"],
  [/FBAN|FBAV|FB_IAB|FBIOS/i, "facebook"],
  [/musical_ly|BytedanceWebview|TikTok/i, "tiktok"],
  [/LinkedInApp/i, "linkedin"],
  [/Snapchat/i, "snapchat"],
];

// Webmail first: mail.google.com must not count as Google search.
const BY_HOST: [RegExp, VisitSource][] = [
  [/(^|\.)(mail\.google\.com|outlook\.live\.com|outlook\.office\.com|mail\.yahoo\.com|mail\.proton\.me|mail\.infomaniak\.com)$/, "email"],
  [/(^|\.)instagram\.com$/, "instagram"],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/, "facebook"],
  [/(^|\.)tiktok\.com$/, "tiktok"],
  [/(^|\.)(t\.co|twitter\.com|x\.com)$/, "x"],
  [/(^|\.)(linkedin\.com|lnkd\.in)$/, "linkedin"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube"],
  [/(^|\.)snapchat\.com$/, "snapchat"],
  [/(^|\.)google\.[a-z.]+$/, "google"],
  [/(^|\.)(bing\.com|duckduckgo\.com|qwant\.com|ecosia\.org|search\.yahoo\.com|search\.brave\.com|startpage\.com)$/, "search"],
];

export function classifyVisit(input: {
  src?: string | null;
  referrer?: string | null;
  userAgent?: string | null;
  /** Hostname of the profile itself: a referrer from the same page is "direct". */
  ownHost?: string | null;
}): { source: VisitSource; refererHost: string | null } {
  if (input.src?.toLowerCase() === "qr") return { source: "qr", refererHost: null };

  const ua = input.userAgent ?? "";
  for (const [re, source] of IN_APP) if (re.test(ua)) return { source, refererHost: null };

  let host: string | null = null;
  try {
    host = input.referrer ? new URL(input.referrer).hostname.toLowerCase().replace(/^www\./, "") : null;
  } catch {
    host = null;
  }
  if (!host || (input.ownHost && host === input.ownHost.toLowerCase().replace(/^www\./, ""))) {
    return { source: "direct", refererHost: null };
  }
  for (const [re, source] of BY_HOST) if (re.test(host)) return { source, refererHost: null };
  return { source: "other", refererHost: host.slice(0, 100) };
}
