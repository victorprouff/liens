/**
 * "Review" block: a button that sends visitors straight to the page where they
 * can leave a review (Google, Tripadvisor, Facebook, Trustpilot or any site).
 */

export type ReviewPlatform = "google" | "tripadvisor" | "facebook" | "trustpilot" | "other";

export const REVIEW_PLATFORM_NAMES: Record<ReviewPlatform, string | null> = {
  google: "Google",
  tripadvisor: "Tripadvisor",
  facebook: "Facebook",
  trustpilot: "Trustpilot",
  other: null,
};

export const REVIEW_STAR_PATH =
  "M12 2.5l2.94 5.96 6.56.95-4.75 4.63 1.12 6.54L12 17.5l-5.87 3.08 1.12-6.54L2.5 9.41l6.56-.95L12 2.5z";

/** A Google Place ID, as shown by Google's Place ID finder (e.g. "ChIJ…"). */
const PLACE_ID_RE = /^(ChIJ|GhIJ|EhIJ)[A-Za-z0-9_-]{10,200}$/;

/**
 * What the owner typed → the review page address, or null when it isn't usable.
 * Accepts an https address (a scheme is added when missing) or a Google Place ID.
 */
export function parseReviewInput(input: string): string | null {
  const s = input.trim();
  if (!s) return null;
  if (PLACE_ID_RE.test(s)) return `https://search.google.com/local/writereview?placeid=${s}`;
  const withScheme = /^[a-z]+:\/\//i.test(s) ? s : `https://${s}`;
  try {
    const u = new URL(withScheme);
    if (u.protocol !== "https:" || !u.hostname.includes(".")) return null;
    return u.toString();
  } catch {
    return null;
  }
}

export function getReviewPlatform(url: string | null | undefined): ReviewPlatform {
  if (!url) return "other";
  let host: string;
  let path: string;
  try {
    const u = new URL(url);
    host = u.hostname.toLowerCase().replace(/^www\./, "");
    path = u.pathname;
  } catch {
    return "other";
  }
  if (
    host === "g.page" || host === "g.co" || host === "maps.app.goo.gl" || host === "goo.gl" ||
    host === "search.google.com" || host === "business.google.com" ||
    (/^(maps\.)?google\.[a-z.]+$/.test(host) && (host.startsWith("maps.") || path.startsWith("/maps") || path.startsWith("/search")))
  ) return "google";
  if (/(^|\.)tripadvisor\.[a-z.]+$/.test(host)) return "tripadvisor";
  if (host === "facebook.com" || host.endsWith(".facebook.com") || host === "fb.com") return "facebook";
  if (host === "trustpilot.com" || host.endsWith(".trustpilot.com")) return "trustpilot";
  return "other";
}
