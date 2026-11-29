"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { Theme } from "@/lib/themes";

interface Props {
  profileUrl: string;
  name: string;
  theme: Theme;
}

/**
 * "Share" button of a public page: share or copy the link, or show a
 * full-screen QR code to scan (at an event, without business cards).
 * Shown to every visitor: the owner doesn't need to be signed in on their phone.
 */
export function ShareButton({ profileUrl, name, theme }: Props) {
  const t = useTranslations("profile.share");
  const [open, setOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [qrSvg, setQrSvg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const wakeLock = useRef<{ release: () => Promise<void> } | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCanShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
  }, []);

  // Escape closes the sheet or the QR code.
  useEffect(() => {
    if (!open && !qrOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (qrOpen) closeQr(); else setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, qrOpen]);

  async function share() {
    try {
      await navigator.share({ title: name, url: profileUrl });
      setOpen(false);
    } catch {
      // Cancelled by the user: keep the sheet open.
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(profileUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  async function showQr() {
    setOpen(false);
    setQrOpen(true);
    if (!qrSvg) {
      // Loaded on demand: most visitors never open it.
      const QRCode = (await import("qrcode")).default;
      // The marker lets the owner's statistics count the scans.
      const url = `${profileUrl}${profileUrl.includes("?") ? "&" : "?"}src=qr`;
      setQrSvg(await QRCode.toString(url, { type: "svg", errorCorrectionLevel: "M", margin: 1, color: { dark: "#111827", light: "#ffffff" } }));
    }
    // Keep the screen on while people scan.
    try {
      const nav = navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> } };
      wakeLock.current = (await nav.wakeLock?.request("screen")) ?? null;
    } catch {}
  }

  function closeQr() {
    setQrOpen(false);
    wakeLock.current?.release().catch(() => {});
    wakeLock.current = null;
  }

  const display = profileUrl.replace(/^https?:\/\//, "");
  const itemCls = "w-full flex items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium text-gray-900 hover:bg-gray-100 transition-colors";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t("button")}
        title={t("button")}
        className={`absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full backdrop-blur transition-all ${theme.button} ${theme.buttonText} ${theme.buttonHover}`}
      >
        <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden>
          <path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v13" />
        </svg>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4" onClick={() => setOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t("title")}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl bg-white p-4 pb-6 shadow-xl"
          >
            <div className="mb-3 flex items-center justify-between px-2">
              <div className="min-w-0">
                <p className="text-base font-semibold text-gray-900">{t("title")}</p>
                <p className="truncate text-xs text-gray-500">{display}</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="text-gray-400 hover:text-gray-700" aria-label={t("close")}>✕</button>
            </div>
            <div className="space-y-1">
              <button type="button" onClick={showQr} className={itemCls}>
                <svg className="h-5 w-5 text-gray-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden>
                  <rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3" />
                </svg>
                <span>
                  {t("showQr")}
                  <span className="block text-xs font-normal text-gray-500">{t("showQrHint")}</span>
                </span>
              </button>
              {canShare && (
                <button type="button" onClick={share} className={itemCls}>
                  <svg className="h-5 w-5 text-gray-500" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden>
                    <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" />
                  </svg>
                  {t("shareLink")}
                </button>
              )}
              <button type="button" onClick={copy} className={itemCls}>
                <svg className="h-5 w-5 text-gray-500" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden>
                  <rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                </svg>
                <span aria-live="polite">{copied ? t("copied") : t("copyLink")}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {qrOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("qrTitle", { name })}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-white p-6"
          onClick={closeQr}
        >
          <p className="text-center text-2xl font-bold text-gray-900">{name}</p>
          <div
            className="aspect-square w-[min(80vw,60vh)] [&>svg]:h-full [&>svg]:w-full"
            // SVG generated in the browser by the qrcode library from the page's own URL.
            dangerouslySetInnerHTML={qrSvg ? { __html: qrSvg } : undefined}
          />
          <p className="text-center text-base text-gray-600">{display}</p>
          <p className="text-center text-sm text-gray-400">{t("qrHint")}</p>
          <button type="button" onClick={closeQr} className="rounded-full border border-gray-300 px-6 py-2 text-sm font-medium text-gray-700">
            {t("close")}
          </button>
        </div>
      )}
    </>
  );
}
