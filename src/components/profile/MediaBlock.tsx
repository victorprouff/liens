"use client";

import { trackClick } from "@/lib/track-click";
import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import type { Theme } from "@/lib/themes";

interface MediaMeta {
  fileUrl?: string | null;
  fileType?: "image" | "pdf" | null;
}

interface Props {
  title: string;
  metadata?: unknown;
  theme: Theme;
  linkId: string;
}

export function MediaBlock({ linkId, title, metadata, theme }: Props) {
  const [open, setOpen] = useState(false);
  const { fileUrl, fileType } = (metadata ?? {}) as MediaMeta;

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!fileUrl) return null;

  function handleClick() {
    trackClick(linkId);
    if (fileType === "pdf") {
      window.open(fileUrl!, "_blank", "noopener,noreferrer");
    } else {
      setOpen(true);
    }
  }

  return (
    <>
      <button
        onClick={handleClick}
        className={`lb-btn relative w-full rounded-xl px-5 py-4 text-sm font-medium transition-all flex items-center justify-center ${theme.button} ${theme.buttonText} ${theme.buttonHover}`}
      >
        {title}
      </button>

      {open && fileType === "image" && createPortal(
        <div
          className="fixed inset-0 z-50 bg-black/90"
          onClick={() => setOpen(false)}
        >
          <button
            onClick={(e) => { e.stopPropagation(); setOpen(false); }}
            className="absolute top-4 right-4 z-10 text-white/70 hover:text-white transition-colors"
            aria-label="Fermer"
          >
            <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path d="M18 6L6 18M6 6l12 12"/>
            </svg>
          </button>
          <div className="h-full overflow-y-auto flex items-start justify-center px-4 pt-16 pb-8">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={fileUrl}
              alt={title}
              onClick={(e) => e.stopPropagation()}
              className="max-w-full w-full sm:max-w-2xl rounded-xl shadow-2xl"
            />
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
