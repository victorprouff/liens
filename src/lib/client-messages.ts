import type { AbstractIntlMessages } from "next-intl";

/**
 * Translations sent to the browser outside the dashboard.
 *
 * The root layout used to send every translation (~75 KB of JSON, most of
 * the HTML) with each page, public pages included. Server components read
 * their texts on the server and need nothing in the browser: only the
 * client components of the public page, the landing and the sign-in pages
 * are listed here. The dashboard layout sends the full set on its own.
 *
 * A new client component (useTranslations in a "use client" file) used
 * outside the dashboard must add its namespace here.
 */
export const PUBLIC_CLIENT_NAMESPACES = [
  "auth",
  "demo",
  "home.hero",
  "profile",
  "contactForm",
] as const;

/** Keeps only the given namespaces (dotted paths allowed, e.g. "home.hero"). */
export function pickMessages(messages: AbstractIntlMessages, paths: readonly string[]): AbstractIntlMessages {
  const out: AbstractIntlMessages = {};
  for (const path of paths) {
    const keys = path.split(".");
    let src: unknown = messages;
    for (const key of keys) src = src && typeof src === "object" ? (src as Record<string, unknown>)[key] : undefined;
    if (src === undefined) continue;
    let dst = out as Record<string, unknown>;
    keys.slice(0, -1).forEach((key) => {
      dst[key] ??= {};
      dst = dst[key] as Record<string, unknown>;
    });
    dst[keys[keys.length - 1]] = src;
  }
  return out;
}
