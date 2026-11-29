"use client";

import { trackClick } from "@/lib/track-click";
import { useState } from "react";
import Image from "next/image";
import type { Theme } from "@/lib/themes";

interface Props {
  linkId: string;
  title: string;
  url: string;
  audioThumb: string | null;
  audioEmbedUrl: string | null; // null = pas d'embed (Qobuz) → ouvre dans un onglet
  theme: Theme;
}

export function AudioBlock({ linkId, title, url, audioThumb, audioEmbedUrl, theme }: Props) {
  const [playing, setPlaying] = useState(false);
  const canEmbed = !!audioEmbedUrl;

  function handleClick() {
    trackClick(linkId);
    if (canEmbed) {
      setPlaying(true);
    } else {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  }

  return (
    <div className="space-y-2">
      {title && (
        <p className={`text-xs font-medium uppercase tracking-wider text-center ${theme.subtext} opacity-70`}>
          {title}
        </p>
      )}

      {playing && audioEmbedUrl ? (
        <iframe
          src={audioEmbedUrl}
          title={title || "Lecteur audio"}
          width="100%"
          height={352}
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          className="rounded-xl"
          style={{ border: 0, display: "block" }}
        />
      ) : (
        <button
          onClick={handleClick}
          className="w-full rounded-xl overflow-hidden shadow-md group relative block"
        >
          {audioThumb ? (
            <div className="relative w-full aspect-square">
              <Image
                src={audioThumb}
                alt={title}
                fill
                className="object-cover"
              />
            </div>
          ) : (
            <div className={`w-full aspect-square flex items-center justify-center ${theme.card}`}>
              <svg className={`w-12 h-12 opacity-20 ${theme.text}`} fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                <path d="M9 18V5l12-2v13" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" />
              </svg>
            </div>
          )}

          <div className="absolute inset-0 bg-black/10 group-hover:bg-black/20 transition-colors" />

          {canEmbed ? (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-16 h-16 rounded-full bg-white/90 group-hover:bg-white group-hover:scale-110 transition-all shadow-lg flex items-center justify-center">
                <svg className="w-6 h-6 text-gray-900 translate-x-0.5" fill="currentColor" viewBox="0 0 24 24">
                  <polygon points="5 3 19 12 5 21 5 3" />
                </svg>
              </div>
            </div>
          ) : (
            <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/70 to-transparent px-4 py-3 flex items-center justify-between">
              <span className="text-white text-sm font-semibold truncate">{title || "Écouter"}</span>
              <span className="text-white/70 text-xs shrink-0 ml-2">↗</span>
            </div>
          )}
        </button>
      )}
    </div>
  );
}
