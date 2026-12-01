/**
 * "Booking" block: a link to an online scheduling page (Calendly, Cal.com,
 * Calrs or any other tool). Calendly and Cal.com pages can also be shown
 * inline on the public page (Premium); other tools open in a new tab.
 */

import { parseMobileBehavior, type MobileBehavior } from "@/lib/mobile-display";

export type BookingProvider = "calendly" | "calcom" | "other";
export type BookingDisplay = "button" | "embed";

export interface BookingData {
  display: BookingDisplay;
  /** On phones: keep the inline agenda, or open the booking page directly. */
  mobile: MobileBehavior;
}

export const BOOKING_PROVIDER_NAMES: Record<BookingProvider, string | null> = {
  calendly: "Calendly",
  calcom: "Cal.com",
  other: null,
};

/** Hosts whose pages can be framed (keep in sync with frame-src in next.config.ts). */
const CALCOM_HOSTS = new Set(["cal.com", "app.cal.com", "cal.eu", "app.cal.eu"]);

export function parseBookingData(metadata: unknown): BookingData {
  const m = metadata as { display?: unknown } | null;
  return { display: m?.display === "embed" ? "embed" : "button", mobile: parseMobileBehavior(metadata) };
}

/** The scheduling page as a URL, only when it is https (anything else is not shown). */
export function parseBookingUrl(url: string | null | undefined): URL | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "https:" ? u : null;
  } catch {
    return null;
  }
}

export function getBookingProvider(url: string | null | undefined): BookingProvider {
  const u = parseBookingUrl(url);
  if (!u) return "other";
  const host = u.hostname.toLowerCase();
  if (host === "calendly.com" || host.endsWith(".calendly.com")) return "calendly";
  if (CALCOM_HOSTS.has(host)) return "calcom";
  return "other";
}

export function canEmbedBooking(url: string | null | undefined): boolean {
  return getBookingProvider(url) !== "other";
}

/** Address to load in the inline frame, or null when the page can't be embedded. */
export function getBookingEmbedUrl(url: string | null | undefined, embedDomain: string): string | null {
  const u = parseBookingUrl(url);
  if (!u) return null;
  const provider = getBookingProvider(url);
  if (provider === "calendly") {
    // Calendly's documented inline-embed parameters.
    u.searchParams.set("embed_type", "Inline");
    u.searchParams.set("embed_domain", embedDomain);
    u.searchParams.set("hide_gdpr_banner", "1");
    return u.toString();
  }
  if (provider === "calcom") return u.toString();
  return null;
}

/** Calendar icon (stroke). */
export const BOOKING_ICON_PATH = "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM9 15l2 2 4-4";
