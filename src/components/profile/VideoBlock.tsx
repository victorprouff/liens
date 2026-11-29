"use client";

import { trackClick } from "@/lib/track-click";
import { useState } from "react";
import Image from "next/image";
import { getVideoInfo } from "@/lib/video";
import type { Theme } from "@/lib/themes";

interface Props {
  linkId: string;
  title: string;
  url: string;
  theme: Theme;
}

export function VideoBlock({ linkId, title, url, theme }: Props) {
  const [playing, setPlaying] = useState(false);
  const video = getVideoInfo(url);
  if (!video) return null;

  const embedUrl = video.embedUrl + (video.embedUrl.includes("?") ? "&" : "?") + "autoplay=1";

  return (
    <div className="space-y-2">
      {title && (
        <p className={`text-xs font-medium uppercase tracking-wider text-center ${theme.subtext} opacity-70`}>
          {title}
        </p>
      )}

      <div className="relative aspect-video rounded-xl overflow-hidden shadow-md">
        {playing ? (
          <iframe
            src={embedUrl}
            title={title || "Vidéo intégrée"}
            className="w-full h-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <button
            onClick={() => {
              trackClick(linkId);
              setPlaying(true);
            }}
            aria-label={`Lire : ${title}`}
            className="relative w-full h-full group"
          >
            {video.thumbnailUrl ? (
              <Image
                src={video.thumbnailUrl}
                alt={title}
                fill
                className="object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gray-900" />
            )}

            {/* Overlay sombre au survol */}
            <div className="absolute inset-0 bg-black/10 group-hover:bg-black/20 transition-colors" />

            {/* Bouton play */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-16 h-16 rounded-full bg-white/90 group-hover:bg-white group-hover:scale-110 transition-all shadow-lg flex items-center justify-center">
                <svg
                  className="w-6 h-6 text-gray-900 translate-x-0.5"
                  fill="currentColor"
                  viewBox="0 0 24 24"
                >
                  <polygon points="5 3 19 12 5 21 5 3" />
                </svg>
              </div>
            </div>
          </button>
        )}
      </div>
    </div>
  );
}
