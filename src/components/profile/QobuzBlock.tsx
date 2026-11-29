"use client";

import { trackClick } from "@/lib/track-click";
import { useEffect, useState } from "react";
import type { Theme } from "@/lib/themes";

interface Props {
  linkId: string;
  title: string;
  url: string;
  theme: Theme;
}

export function QobuzBlock({ linkId, title, url, theme }: Props) {
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch(`/api/og-image?url=${encodeURIComponent(url)}`)
      .then((r) => r.json())
      .then((d) => setCoverUrl(d.image ?? null))
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, [url]);

  function handleClick() {
    trackClick(linkId);
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="space-y-2">
      {title && (
        <p className={`text-xs font-medium uppercase tracking-wider text-center ${theme.subtext} opacity-70`}>
          {title}
        </p>
      )}

      <button
        onClick={handleClick}
        className="w-full rounded-xl overflow-hidden shadow-md group relative block"
      >
        {loaded && coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={coverUrl}
            alt={title}
            className="w-full aspect-square object-cover"
          />
        ) : (
          <div className={`w-full aspect-square flex items-center justify-center ${theme.card}`}>
            {!loaded && (
              <svg className={`w-8 h-8 opacity-20 animate-pulse ${theme.text}`} fill="currentColor" viewBox="0 0 24 24">
                <path d="M9 18V5l12-2v13M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm12-2a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />
              </svg>
            )}
          </div>
        )}

        {/* Overlay Qobuz */}
        <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/70 to-transparent px-4 py-3 flex items-center justify-between">
          <span className="text-white text-xs font-semibold truncate">{title || "Écouter"}</span>
          <span className="text-white/70 text-xs shrink-0 ml-2">Qobuz ↗</span>
        </div>
      </button>
    </div>
  );
}
