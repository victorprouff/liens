import { cleanSocialUrl } from "@/lib/block-metadata";
import { socialIdFromUrl } from "@/lib/linktree-import";

/** Who the page is for: first question of the guided start (User.pagePurpose). */
export const PAGE_PURPOSES = ["personal", "creator", "business", "association"] as const;
export type PagePurpose = (typeof PAGE_PURPOSES)[number];

export function isPagePurpose(v: unknown): v is PagePurpose {
  return PAGE_PURPOSES.includes(v as PagePurpose);
}

/** Businesses and associations are asked for a phone number and an email. */
export function asksContact(purpose: PagePurpose | null): boolean {
  return purpose === "business" || purpose === "association";
}

/** Networks shown first for each purpose; the others are behind "Other networks". */
export const MAIN_NETWORKS: Record<PagePurpose, string[]> = {
  personal: ["instagram", "tiktok", "youtube", "snapchat", "x", "linkedin"],
  creator: ["instagram", "tiktok", "youtube", "twitch", "threads", "facebook"],
  business: ["instagram", "facebook", "linkedin", "whatsapp", "tiktok", "youtube"],
  association: ["instagram", "facebook", "whatsapp", "youtube", "discord", "linkedin"],
};

const HANDLE_URL: Record<string, (handle: string) => string> = {
  youtube: (h) => `https://youtube.com/@${h}`,
  instagram: (h) => `https://instagram.com/${h}`,
  tiktok: (h) => `https://tiktok.com/@${h}`,
  facebook: (h) => `https://facebook.com/${h}`,
  x: (h) => `https://x.com/${h}`,
  snapchat: (h) => `https://snapchat.com/add/${h}`,
  bluesky: (h) => `https://bsky.app/profile/${h.includes(".") ? h : `${h}.bsky.social`}`,
  linkedin: (h) => `https://linkedin.com/in/${h}`,
  github: (h) => `https://github.com/${h}`,
  discord: (h) => `https://discord.gg/${h}`,
  twitch: (h) => `https://twitch.tv/${h}`,
  threads: (h) => `https://threads.net/@${h}`,
  pinterest: (h) => `https://pinterest.com/${h}`,
  telegram: (h) => `https://t.me/${h}`,
};

/**
 * Address of a profile from what people type: a username ("@marie"), a link
 * with or without https, a phone number for WhatsApp, "@marie@instance" for
 * Mastodon. Null when it can't be understood.
 */
export function socialUrl(network: string, input: string): string | null {
  const value = input.trim();
  if (!value) return null;
  if (value.includes("/") || socialIdFromUrl(`https://${value}`)) return cleanSocialUrl(value);

  if (network === "whatsapp") {
    // wa.me needs the country code: "06…" alone could be any country.
    const digits = value.replace(/^\s*(\+|00)/, "").replace(/\D/g, "");
    return /^[\d\s().+-]+$/.test(value) && /^[1-9]\d{7,14}$/.test(digits) ? `https://wa.me/${digits}` : null;
  }
  if (network === "mastodon") {
    const m = /^@?([\w.-]+)@([a-z0-9-]+(?:\.[a-z0-9-]+)+)$/i.exec(value);
    return m ? `https://${m[2].toLowerCase()}/@${m[1]}` : null;
  }
  const handle = value.replace(/^@/, "");
  if (!/^[\p{L}\p{N}._-]{1,100}$/u.test(handle)) return null;
  return HANDLE_URL[network]?.(encodeURIComponent(handle)) ?? null;
}
