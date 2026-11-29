"use client";

import type React from "react";
import { useEffect } from "react";
import type { Theme, CustomThemeData } from "@/lib/themes";
import { buildCustomThemeVars } from "@/lib/themes";
import { MarkdownBio } from "./MarkdownBio";
import { VideoBlock } from "./VideoBlock";
import { AudioBlock } from "./AudioBlock";
import { HoursBlock } from "./HoursBlock";
import { AddressBlock } from "./AddressBlock";
import { SocialsBlock } from "./SocialsBlock";
import { MediaBlock } from "./MediaBlock";
import { AnnouncementBlock } from "./AnnouncementBlock";
import { ShareButton } from "./ShareButton";
import { getVideoInfo } from "@/lib/video";
import { getAudioInfo } from "@/lib/audio";
import { getFaviconUrl, DEFAULT_FAVICON } from "@/lib/favicon";
import { CONTACT_ICON_PATH } from "@/lib/contact";
import { Logo } from "@/components/Logo";
import Image from "next/image";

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
  avatarSize: number;
  theme: string;
  links: Link[];
}

interface Props {
  user: User;
  theme: Theme;
  isPremium: boolean;
  appUrl: string;
  /** Public address of the page (subdomain in SaaS mode), for the Share button. */
  profileUrl: string;
  customTheme?: CustomThemeData;
}

export function ProfilePage({ user, theme, isPremium, appUrl, profileUrl, customTheme }: Props) {
  // Count the visit (the page is static, so this is done from the browser).
  useEffect(() => {
    const url = new URL(window.location.href);
    const src = url.searchParams.get("src");
    fetch(`/api/view/${encodeURIComponent(user.username)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ src, referrer: document.referrer || null }),
      keepalive: true,
    }).catch(() => {});
    // Drop the QR marker so a visitor who shares the page doesn't pass it on.
    if (src) {
      url.searchParams.delete("src");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
  }, [user.username]);

  function handleClick(linkId: string, url: string) {
    fetch(`/api/track/${linkId}`, { method: "POST" }).catch(() => {});
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <main
      className={`relative min-h-screen ${theme.bg} py-16 px-4`}
      style={customTheme ? buildCustomThemeVars(customTheme) as React.CSSProperties : undefined}
    >
      <ShareButton profileUrl={profileUrl} name={user.displayName ?? user.username} theme={theme} />
      <div className="max-w-sm md:max-w-2xl mx-auto space-y-8">
        {/* Header */}
        <div className={`text-center space-y-3 ${customTheme?.bgImage ? "cc-card rounded-2xl px-6 py-8" : ""}`}>
          {user.avatarUrl && (
            (user.avatarUrl.startsWith("/api/") || user.avatarUrl.endsWith(".svg")) ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.avatarUrl}
                alt={user.displayName ?? user.username}
                style={{ width: user.avatarSize, height: user.avatarSize }}
                className="rounded-full mx-auto object-cover"
              />
            ) : (
              <Image
                src={user.avatarUrl}
                alt={user.displayName ?? user.username}
                width={user.avatarSize}
                height={user.avatarSize}
                style={{ width: user.avatarSize, height: user.avatarSize }}
                className="rounded-full mx-auto object-cover"
              />
            )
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
              <HoursBlock key={link.id} title={link.title} metadata={link.metadata} theme={theme} isPremium={isPremium} />
            ) : link.type === "address" ? (
              <AddressBlock key={link.id} title={link.title} metadata={link.metadata} theme={theme} />
            ) : link.type === "socials" ? (
              <SocialsBlock key={link.id} metadata={link.metadata} theme={theme} />
            ) : link.type === "media" ? (
              isPremium ? (
                <MediaBlock
                  key={link.id}
                  title={link.title}
                  metadata={link.metadata}
                  theme={theme}
                  onTrack={() => fetch(`/api/track/${link.id}`, { method: "POST" }).catch(() => {})}
                />
              ) : null
            ) : link.type === "announcement" ? (
              isPremium ? <AnnouncementBlock key={link.id} title={link.title} metadata={link.metadata} theme={theme} /> : null
            ) : link.type === "contact" ? (
              <a
                key={link.id}
                href={`/api/vcard/${link.id}`}
                download
                onClick={() => fetch(`/api/track/${link.id}`, { method: "POST" }).catch(() => {})}
                className={`relative w-full rounded-xl px-12 py-4 text-sm font-medium flex items-center justify-center text-center transition-all ${theme.button} ${theme.buttonText} ${theme.buttonHover}`}
              >
                <svg className="absolute left-4 w-5 h-5 opacity-70" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden>
                  <path d={CONTACT_ICON_PATH} />
                </svg>
                {link.title}
              </a>
            ) : link.type === "separator" ? (
              <div key={link.id} className={`flex items-center gap-3 py-1 ${theme.subtext} ${customTheme?.bgImage ? "" : "opacity-60"}`}>
                <div className="flex-1 h-px bg-current opacity-40" />
                {link.title && (
                  <span className="text-xs font-medium uppercase tracking-wider whitespace-nowrap">
                    {link.title}
                  </span>
                )}
                <div className="flex-1 h-px bg-current opacity-40" />
              </div>
            ) : link.showPreview && link.url && getVideoInfo(link.url) ? (
              (link.metadata as { previewMode?: string } | null)?.previewMode === "thumbnail" ? (
                /* ── Bouton miniature 48×48 ─── */
                <button
                  key={link.id}
                  onClick={() => link.url && handleClick(link.id, link.url)}
                  className={`w-full rounded-xl overflow-hidden flex items-center transition-all ${theme.button} ${theme.buttonText} ${theme.buttonHover}`}
                >
                  {(() => {
                    const thumb = getVideoInfo(link.url!)?.thumbnailUrl;
                    return (
                      <div className="w-12 h-12 shrink-0 overflow-hidden flex items-center justify-center">
                        {thumb ? (
                          <Image src={thumb} alt="" width={48} height={48} className="w-full h-full object-cover" />
                        ) : (
                          <svg className="w-5 h-5 opacity-60" fill="currentColor" viewBox="0 0 24 24">
                            <polygon points="5 3 19 12 5 21 5 3" />
                          </svg>
                        )}
                      </div>
                    );
                  })()}
                  <span className="flex-1 text-center px-3 text-sm font-medium">{link.title}</span>
                  <div className="w-12 shrink-0" aria-hidden />
                </button>
              ) : (
                <VideoBlock
                  key={link.id}
                  linkId={link.id}
                  title={link.title}
                  url={link.url}
                  theme={theme}
                />
              )
            ) : link.showPreview && link.url && getAudioInfo(link.url) ? (
              (link.metadata as { previewMode?: string } | null)?.previewMode === "thumbnail" ? (
                /* ── Bouton miniature audio 48×48 ─── */
                <button
                  key={link.id}
                  onClick={() => link.url && handleClick(link.id, link.url)}
                  className={`w-full rounded-xl overflow-hidden flex items-center transition-all ${theme.button} ${theme.buttonText} ${theme.buttonHover}`}
                >
                  <div className="w-12 h-12 shrink-0 overflow-hidden flex items-center justify-center">
                    {link.audioThumb ? (
                      <Image src={link.audioThumb} alt="" width={48} height={48} className="w-full h-full object-cover" />
                    ) : (
                      (() => {
                        const svcFavicon = getFaviconUrl(link.url);
                        return svcFavicon ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={svcFavicon} alt="" className="w-8 h-8 rounded object-contain" />
                        ) : (
                          <svg className="w-5 h-5 opacity-60" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                            <path d="M9 18V5l12-2v13" strokeLinecap="round" strokeLinejoin="round" />
                            <circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" />
                          </svg>
                        );
                      })()
                    )}
                  </div>
                  <span className="flex-1 text-center px-3 text-sm font-medium">{link.title}</span>
                  <div className="w-12 shrink-0" aria-hidden />
                </button>
              ) : (
                <AudioBlock
                  key={link.id}
                  linkId={link.id}
                  title={link.title}
                  url={link.url}
                  audioThumb={link.audioThumb ?? null}
                  audioEmbedUrl={link.audioEmbedUrl ?? null}
                  theme={theme}
                />
              )
            ) : (
              (() => {
                const desc = (link.metadata as { description?: string } | null)?.description;
                const favicon = link.iconUrl || getFaviconUrl(link.url);
                return (
                  <div key={link.id} className={desc ? "space-y-1.5" : ""}>
                    {desc && (
                      <p className={`text-xs text-center px-2 ${theme.subtext} opacity-75`}>{desc}</p>
                    )}
                    <button
                      onClick={() => link.url && handleClick(link.id, link.url)}
                      className={`relative w-full rounded-xl px-5 py-4 text-sm font-medium transition-all flex items-center justify-center ${theme.button} ${theme.buttonText} ${theme.buttonHover}`}
                    >
                      {favicon ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={favicon}
                          alt=""
                          aria-hidden
                          className="absolute left-4 w-5 h-5 rounded object-contain"
                          onError={(e) => { (e.currentTarget as HTMLImageElement).src = DEFAULT_FAVICON; }}
                        />
                      ) : null}
                      {link.title}
                    </button>
                  </div>
                );
              })()
            )
          )}
        </div>

        {/* Footer */}
        {!isPremium && (
          <a
            href={appUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`flex items-center justify-center gap-2 py-1 text-sm font-medium ${theme.subtext} opacity-70 hover:opacity-100 transition-opacity`}
          >
            <Logo size={18} showText={false} />
            <span>Créer ma page · liens.app</span>
          </a>
        )}
      </div>
    </main>
  );
}
