/**
 * Per-block behaviour on phones, stored in the block's metadata as `mobile`.
 * "same" keeps the desktop display; "link" skips the inline content (agenda,
 * player…) and opens the target page directly, which reads better on a small
 * screen. Blocks with heavy inline content can reuse this setting.
 */

export const MOBILE_BEHAVIORS = ["same", "link"] as const;
export type MobileBehavior = (typeof MOBILE_BEHAVIORS)[number];

/** Screens narrower than Tailwind's `md` breakpoint count as phones. */
export const MOBILE_MEDIA_QUERY = "(max-width: 767px)";

export function parseMobileBehavior(metadata: unknown): MobileBehavior {
  const m = metadata as { mobile?: unknown } | null;
  return m?.mobile === "link" ? "link" : "same";
}

/** True in the browser on a phone-sized screen (always false on the server). */
export function isMobileViewport(): boolean {
  return typeof window !== "undefined" && window.matchMedia(MOBILE_MEDIA_QUERY).matches;
}
