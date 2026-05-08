"use client";

import { useState, useEffect } from "react";
import type { Theme } from "@/lib/themes";

interface MediaMeta {
  fileUrl?: string | null;
  fileType?: "image" | "pdf" | null;
}

interface Props {
  title: string;
  metadata?: unknown;
  theme: Theme;
  onTrack: () => void;
}

export function MediaBlock({ title, metadata, theme, onTrack }: Props) {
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
    onTrack();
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
        className={`relative w-full rounded-xl px-5 py-4 text-sm font-medium transition-all flex items-center justify-center gap-2 ${theme.button} ${theme.buttonText} ${theme.buttonHover}`}
      >
        {fileType === "pdf" ? (
          <svg className="w-4 h-4 shrink-0 opacity-70" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
            <polyline points="14 2 14 8 20 8"/>
            <line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/>
          </svg>
        ) : (
          <svg className="w-4 h-4 shrink-0 opacity-70" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <rect x="3" y="3" width="18" height="18" rx="2"/>
            <circle cx="8.5" cy="8.5" r="1.5"/>
            <polyline points="21 15 16 10 5 21"/>
          </svg>
        )}
        {title}
      </button>

      {open && fileType === "image" && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex flex-col"
          onClick={() => setOpen(false)}
        >
          <div className="flex justify-end p-4 shrink-0">
            <button
              onClick={() => setOpen(false)}
              className="text-white/70 hover:text-white transition-colors"
              aria-label="Fermer"
            >
              <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path d="M18 6L6 18M6 6l12 12"/>
              </svg>
            </button>
          </div>
          <div
            className="flex-1 overflow-y-auto flex items-start justify-center px-4 pb-8"
            onClick={(e) => e.stopPropagation()}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={fileUrl}
              alt={title}
              className="max-w-full w-full sm:max-w-2xl rounded-xl shadow-2xl"
            />
          </div>
        </div>
      )}
    </>
  );
}
