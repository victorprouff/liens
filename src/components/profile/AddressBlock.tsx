"use client";

import { parseAddressData, buildMapUrl } from "@/lib/address";
import type { Theme } from "@/lib/themes";
import { useTranslations } from "next-intl";

interface Props {
  title: string;
  metadata: unknown;
  theme: Theme;
}

export function AddressBlock({ title, metadata, theme }: Props) {
  const t = useTranslations("profile.address");
  const a = parseAddressData(metadata);
  const hasAddress = !!(a.line1 || a.city);
  const mapUrl = hasAddress ? buildMapUrl(a) : null;

  return (
    <div className={`rounded-xl overflow-hidden ${theme.card}`}>
      <div className="px-4 py-3 border-b border-black/10 flex items-center gap-2">
        <svg className={`w-4 h-4 shrink-0 ${theme.subtext} opacity-70`} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"/><circle cx="12" cy="9" r="2.5"/>
        </svg>
        <span className={`text-sm font-semibold ${theme.text}`}>{title || t("defaultTitle")}</span>
      </div>

      <div className="px-4 py-3 space-y-3">
        {hasAddress ? (
          <div className={`text-sm space-y-0.5 ${theme.subtext}`}>
            {a.line1 && <p>{a.line1}</p>}
            {a.line2 && <p>{a.line2}</p>}
            {(a.postalCode || a.city) && (
              <p>{[a.postalCode, a.city].filter(Boolean).join(" ")}</p>
            )}
            {a.country && <p>{a.country}</p>}
            {a.phone && (
              <a
                href={`tel:${a.phone.replace(/\s/g, "")}`}
                className={`block mt-2 ${theme.text} underline underline-offset-2`}
              >
                {a.phone}
              </a>
            )}
          </div>
        ) : (
          <p className={`text-sm ${theme.subtext} opacity-40`}>{t("noAddress")}</p>
        )}

        {mapUrl && (
          <a
            href={mapUrl}
            target="_blank"
            rel="noopener noreferrer nofollow ugc"
            className={`flex items-center justify-center gap-2 w-full rounded-lg px-4 py-2.5 text-sm font-medium transition-all ${theme.button} ${theme.buttonText} ${theme.buttonHover}`}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"/><circle cx="12" cy="9" r="2.5"/>
            </svg>
            {t("viewOnMaps")}
          </a>
        )}
      </div>
    </div>
  );
}
