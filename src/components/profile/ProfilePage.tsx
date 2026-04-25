"use client";

import type { Theme } from "@/lib/themes";
import { MarkdownBio } from "./MarkdownBio";
import { getVideoInfo } from "@/lib/video";

interface Link {
  id: string;
  type: string;
  title: string;
  url: string | null;
  showPreview: boolean;
  iconUrl: string | null;
}

interface User {
  username: string;
  displayName: string | null;
  tagline: string | null;
  bio: string | null;
  avatarUrl: string | null;
  theme: string;
  links: Link[];
}

interface Props {
  user: User;
  theme: Theme;
}

export function ProfilePage({ user, theme }: Props) {
  function handleClick(linkId: string, url: string) {
    fetch(`/api/track/${linkId}`, { method: "POST" }).catch(() => {});
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <main className={`min-h-screen ${theme.bg} py-16 px-4`}>
      <div className="max-w-sm mx-auto space-y-8">
        {/* Header */}
        <div className="text-center space-y-3">
          {user.avatarUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.avatarUrl}
              alt={user.displayName ?? user.username}
              width={80}
              height={80}
              className="rounded-full mx-auto object-cover"
            />
          )}
          <h1 className={`text-2xl font-bold ${theme.text}`}>
            {user.displayName ?? user.username}
          </h1>
          {user.tagline && (
            <p className={`text-sm font-medium ${theme.subtext}`}>{user.tagline}</p>
          )}
          {user.bio && (
            <MarkdownBio
              content={user.bio}
              textClass={theme.text}
              subtextClass={theme.subtext}
            />
          )}
        </div>

        {/* Links & separators */}
        <div className="space-y-3">
          {user.links.map((link) =>
            link.type === "separator" ? (
              <div key={link.id} className={`flex items-center gap-3 py-1 ${theme.subtext} opacity-60`}>
                <div className="flex-1 h-px bg-current opacity-40" />
                {link.title && (
                  <span className="text-xs font-medium uppercase tracking-wider whitespace-nowrap">
                    {link.title}
                  </span>
                )}
                <div className="flex-1 h-px bg-current opacity-40" />
              </div>
            ) : (() => {
              const video = link.showPreview && link.url ? getVideoInfo(link.url) : null;
              if (video) {
                return (
                  <div key={link.id} className="space-y-2">
                    {link.title && (
                      <p className={`text-xs font-medium uppercase tracking-wider text-center ${theme.subtext} opacity-70`}>
                        {link.title}
                      </p>
                    )}
                    <div className="aspect-video rounded-xl overflow-hidden shadow-md">
                      <iframe
                        src={video.embedUrl}
                        className="w-full h-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        loading="lazy"
                      />
                    </div>
                  </div>
                );
              }
              return (
                <button
                  key={link.id}
                  onClick={() => link.url && handleClick(link.id, link.url)}
                  className={`w-full rounded-xl px-5 py-4 text-sm font-medium transition-all ${theme.button} ${theme.buttonText} ${theme.buttonHover}`}
                >
                  {link.title}
                </button>
              );
            })()
          )}
        </div>

        {/* Footer */}
        <p className={`text-center text-xs ${theme.subtext} opacity-60`}>
          liens.app
        </p>
      </div>
    </main>
  );
}
