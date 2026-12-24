"use client";

import { trackClick } from "@/lib/track-click";
import { useState } from "react";
import { useTranslations } from "next-intl";
import type { Theme } from "@/lib/themes";
import { isMobileViewport } from "@/lib/mobile-display";
import { BOOKING_ICON_PATH, canEmbedBooking, getBookingEmbedUrl, parseBookingData, parseBookingUrl } from "@/lib/booking";

interface Props {
  linkId: string;
  title: string;
  url: string | null;
  metadata: unknown;
  theme: Theme;
  isPremium: boolean;
  /** Dashboard preview: no navigation, no tracking. */
  preview?: boolean;
  compact?: boolean;
}

/**
 * Appointment booking on the public page. As a button, it opens the
 * scheduling page; inline (Premium, Calendly / Cal.com), the calendar is
 * only loaded once the visitor asks for it, so no third-party request is
 * made before that.
 */
export function BookingBlock({ linkId, title, url, metadata, theme, isPremium, preview = false, compact = false }: Props) {
  const t = useTranslations("profile.booking");
  // Frame address, set on the first click (needs the page's own host name).
  const [embedUrl, setEmbedUrl] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const page = parseBookingUrl(url);
  if (!page && !preview) return null;

  const settings = parseBookingData(metadata);
  const inline = isPremium && settings.display === "embed" && canEmbedBooking(url);
  const track = () => trackClick(linkId);

  const icon = (
    <svg className={`absolute ${compact ? "left-3 w-4 h-4" : "left-4 w-5 h-5"} opacity-70`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden>
      <path d={BOOKING_ICON_PATH} />
    </svg>
  );
  const buttonCls = `lb-btn relative w-full rounded-xl ${compact ? "px-10 py-3 text-xs" : "px-12 py-4 text-sm"} font-medium flex items-center justify-center text-center transition-all ${theme.button} ${theme.buttonText} ${preview ? "" : theme.buttonHover}`;

  if (preview || !page) {
    return <div className={buttonCls}>{icon}{title}</div>;
  }

  if (inline) {
    // A link underneath, so phones set to "open the booking page" just follow it.
    return (
      <div className="space-y-2">
        <a
          href={page.toString()}
          target="_blank"
          rel="noopener noreferrer nofollow ugc"
          role="button"
          aria-expanded={open}
          onClick={(e) => {
            if (settings.mobile === "link" && isMobileViewport()) { track(); return; }
            e.preventDefault();
            if (!open) {
              track();
              if (!embedUrl) setEmbedUrl(getBookingEmbedUrl(url, window.location.hostname));
            }
            setOpen((o) => !o);
          }}
          className={buttonCls}
        >
          {icon}
          {title}
          <svg className={`absolute right-4 w-4 h-4 opacity-60 transition-transform ${open ? "rotate-180" : ""} ${settings.mobile === "link" ? "max-md:hidden" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden>
            <path d="m6 9 6 6 6-6" />
          </svg>
        </a>
        {open && embedUrl && (
          <div className="rounded-xl overflow-hidden bg-white shadow-md">
            <iframe
              src={embedUrl}
              title={title}
              className="w-full border-0"
              style={{ height: 700 }}
              loading="lazy"
            />
            <a
              href={page.toString()}
              target="_blank"
              rel="noopener noreferrer nofollow ugc"
              className="block border-t border-gray-100 py-2.5 text-center text-xs text-gray-500 hover:text-gray-900 transition-colors"
            >
              {t("openNewTab")} ↗
            </a>
          </div>
        )}
      </div>
    );
  }

  return (
    <a href={page.toString()} target="_blank" rel="noopener noreferrer nofollow ugc" onClick={track} className={buttonCls}>
      {icon}
      {title}
    </a>
  );
}
