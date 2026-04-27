"use client";

import type { Theme } from "@/lib/themes";
import { MarkdownBio } from "./MarkdownBio";
import { VideoBlock } from "./VideoBlock";
import { AudioBlock } from "./AudioBlock";
import { HoursBlock } from "./HoursBlock";
import { AddressBlock } from "./AddressBlock";
import { SocialsBlock } from "./SocialsBlock";
import { getVideoInfo } from "@/lib/video";
import { getAudioInfo } from "@/lib/audio";
import { getFaviconUrl, DEFAULT_FAVICON } from "@/lib/favicon";

interface Link {
  id: string;
  type: string;
  title: string;
  url: string | null;
  showPreview: boolean;
  iconUrl: string | null;
  metadata?: unknown;
  audioThumb?: string | null;
  audioEmbedUrl?: string | null;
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
            link.type === "hours" ? (
              <HoursBlock key={link.id} title={link.title} metadata={link.metadata} theme={theme} />
            ) : link.type === "address" ? (
              <AddressBlock key={link.id} title={link.title} metadata={link.metadata} theme={theme} />
            ) : link.type === "socials" ? (
              <SocialsBlock key={link.id} metadata={link.metadata} />
            ) : link.type === "separator" ? (
              <div key={link.id} className={`flex items-center gap-3 py-1 ${theme.subtext} opacity-60`}>
                <div className="flex-1 h-px bg-current opacity-40" />
                {link.title && (
                  <span className="text-xs font-medium uppercase tracking-wider whitespace-nowrap">
                    {link.title}
                  </span>
                )}
                <div className="flex-1 h-px bg-current opacity-40" />
              </div>
            ) : link.showPreview && link.url && getVideoInfo(link.url) ? (
              <VideoBlock
                key={link.id}
                linkId={link.id}
                title={link.title}
                url={link.url}
                theme={theme}
              />
            ) : link.showPreview && link.url && getAudioInfo(link.url) ? (
              <AudioBlock
                key={link.id}
                linkId={link.id}
                title={link.title}
                url={link.url}
                audioThumb={link.audioThumb ?? null}
                audioEmbedUrl={link.audioEmbedUrl ?? null}
                theme={theme}
              />
            ) : (
              <button
                key={link.id}
                onClick={() => link.url && handleClick(link.id, link.url)}
                className={`relative w-full rounded-xl px-5 py-4 text-sm font-medium transition-all flex items-center justify-center ${theme.button} ${theme.buttonText} ${theme.buttonHover}`}
              >
                {(() => {
                  const favicon = link.iconUrl || getFaviconUrl(link.url);
                  return favicon ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={favicon}
                      alt=""
                      aria-hidden
                      className="absolute left-4 w-5 h-5 rounded object-contain"
                      onError={(e) => { (e.currentTarget as HTMLImageElement).src = DEFAULT_FAVICON; }}
                    />
                  ) : null;
                })()}
                {link.title}
              </button>
            )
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
