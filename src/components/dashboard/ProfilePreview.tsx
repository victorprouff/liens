"use client";

import { DEFAULT_PAGE_STYLE, type PageStyle } from "@/lib/page-style";
import { PAGE_FONT_CLASS } from "@/lib/page-fonts";
import { CONTACT_ICON_PATH, hasQuickActions, parseContactData } from "@/lib/contact";
import { ContactActions } from "@/components/profile/ContactActions";
import { isFeaturedLink } from "@/lib/featured-link";
import { AnnouncementBlock } from "@/components/profile/AnnouncementBlock";
import { MenuBlock } from "@/components/profile/MenuBlock";
import { EventsBlock } from "@/components/profile/EventsBlock";
import { ContactFormBlock } from "@/components/profile/ContactFormBlock";
import { Avatar } from "@/components/profile/Avatar";
import { BookingBlock } from "@/components/profile/BookingBlock";
import { ReviewBlock } from "@/components/profile/ReviewBlock";
import { PaymentBlock } from "@/components/profile/PaymentBlock";
import { TextBlock } from "@/components/profile/TextBlock";
import { groupLinksIntoRows } from "@/lib/link-grid";
import type { AvatarCrop } from "@/lib/avatar-crop";
import { useState } from "react";
import type React from "react";
import type { Theme, CustomThemeData } from "@/lib/themes";
import { buildCustomThemeVars } from "@/lib/themes";
import { MarkdownBio } from "@/components/profile/MarkdownBio";
import { getVideoInfo } from "@/lib/video";
import { getFaviconUrl } from "@/lib/favicon";
import { PdfIcon, isPdfUrl } from "@/components/profile/PdfIcon";
import { getAudioInfo, AUDIO_PROVIDER_LABELS } from "@/lib/audio";
import { parseHoursData, DAY_SHORT, formatSlots } from "@/lib/hours";
import { parseAddressData, formatAddressLine } from "@/lib/address";
import { parseSocialsData, getFilledNetworks } from "@/lib/socials";

type ViewMode = "mobile" | "desktop";

interface Link {
  id: string;
  type: string;
  title: string;
  url?: string | null;
  enabled?: boolean;
  showPreview?: boolean;
  metadata?: unknown;
  iconUrl?: string | null;
}

/** Simple link buttons and the "save contact" button: the blocks a separator can lay out in columns. */
function isPlainLink(link: Link): boolean {
  if (link.type === "contact") return !hasQuickActions(link.metadata);
  if ((link.type ?? "link") !== "link" || isFeaturedLink(link)) return false;
  return !(link.showPreview && link.url && (getVideoInfo(link.url) || getAudioInfo(link.url)));
}

interface Props {
  username: string;
  displayName: string;
  tagline: string;
  bio: string;
  avatarUrl: string;
  avatarSize: number;
  avatarCrop?: AvatarCrop;
  theme: Theme;
  links: Link[];
  appUrl: string;
  isMultiTenant?: boolean;
  customTheme?: CustomThemeData;
  pageStyle?: PageStyle;
  /** Phone frame only, without the phone / computer switch. */
  phoneOnly?: boolean;
}

function buildProfileUrl(appUrl: string, username: string, isMultiTenant: boolean) {
  if (isMultiTenant) {
    const { protocol, hostname } = new URL(appUrl);
    return `${protocol}//${username}.${hostname}`;
  }
  return `${appUrl}/${username}`;
}

export function ProfilePreview({ username, displayName, tagline, bio, avatarUrl, avatarSize, avatarCrop, theme, links, appUrl, isMultiTenant = false, customTheme, pageStyle = DEFAULT_PAGE_STYLE, phoneOnly = false }: Props) {
  const [mode, setMode] = useState<ViewMode>("mobile");
  const name = displayName || username || "Votre nom";

  const renderBlock = (link: Link) => (
              link.type === "text" ? (
                <TextBlock key={link.id} title={link.title} metadata={link.metadata} theme={theme} compact={mode === "mobile"} />
              ) : link.type === "socials" ? (
                <div key={link.id} className="flex flex-wrap justify-center gap-1.5">
                  {(() => {
                    const mono = (link.metadata as { monochrome?: boolean } | null)?.monochrome ?? false;
                    const nets = getFilledNetworks(parseSocialsData(link.metadata));
                    if (nets.length === 0) {
                      return <span className={`text-[10px] ${theme.subtext} opacity-40 italic`}>Réseaux sociaux</span>;
                    }
                    return nets.map((n) => (
                      mono ? (
                        <span key={n.id} title={n.name} className={`w-5 h-5 flex items-center justify-center opacity-60 ${theme.text}`}>
                          <svg width={13} height={13} viewBox="0 0 24 24" fill="currentColor">
                            <path d={n.icon} />
                          </svg>
                        </span>
                      ) : (
                        <span
                          key={n.id}
                          title={n.name}
                          className="w-6 h-6 rounded-full flex items-center justify-center"
                          style={{ backgroundColor: n.color }}
                        >
                          <svg width={11} height={11} viewBox="0 0 24 24" fill={n.lightIcon ? "#000" : "#fff"}>
                            <path d={n.icon} />
                          </svg>
                        </span>
                      )
                    ));
                  })()}
                </div>
              ) : link.type === "address" ? (
                <div key={link.id} className={`rounded-lg overflow-hidden text-[10px] ${theme.card}`}>
                  <div className={`px-2 py-1.5 flex items-center gap-1.5 border-b border-current border-opacity-10`}>
                    <svg className={`w-2.5 h-2.5 ${theme.subtext} opacity-60`} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"/><circle cx="12" cy="9" r="2.5"/>
                    </svg>
                    <span className={`font-semibold ${theme.text}`}>{link.title || "Adresse"}</span>
                  </div>
                  <div className={`px-2 py-1.5 ${theme.subtext} opacity-70 space-y-0.5`}>
                    {(() => {
                      const a = parseAddressData(link.metadata);
                      const line = formatAddressLine(a);
                      return line
                        ? <>
                            <p className="truncate">{a.line1}</p>
                            <p className="truncate">{[a.postalCode, a.city].filter(Boolean).join(" ")}</p>
                          </>
                        : <p className="opacity-40 italic">Aucune adresse</p>;
                    })()}
                  </div>
                </div>
              ) : link.type === "hours" ? (
                <div key={link.id} className={`rounded-lg overflow-hidden text-[10px] ${theme.card}`}>
                  <div className={`px-2 py-1.5 flex justify-between items-center border-b border-current border-opacity-10`}>
                    <span className={`font-semibold ${theme.text}`}>{link.title || "Horaires"}</span>
                    <svg className={`w-3 h-3 ${theme.subtext} opacity-60`} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" />
                    </svg>
                  </div>
                  <div className="px-2 py-1 space-y-0.5">
                    {parseHoursData(link.metadata).map((day, i) => (
                      <div key={i} className={`flex justify-between gap-2 ${theme.subtext} opacity-70`}>
                        <span className="shrink-0">{DAY_SHORT[i]}</span>
                        <span className="text-right truncate">{formatSlots(day)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : link.type === "announcement" ? (
                <AnnouncementBlock key={link.id} title={link.title} metadata={link.metadata} theme={theme} />
              ) : link.type === "menu" ? (
                <MenuBlock key={link.id} id={link.id} title={link.title} metadata={link.metadata} theme={theme} />
              ) : link.type === "form" ? (
                <ContactFormBlock key={link.id} linkId={link.id} title={link.title} metadata={link.metadata} theme={theme} ownerName={name} preview />
              ) : link.type === "events" ? (
                <EventsBlock key={link.id} title={link.title} metadata={link.metadata} theme={theme} />
              ) : link.type === "booking" ? (
                <BookingBlock key={link.id} linkId={link.id} title={link.title} url={link.url ?? null} metadata={link.metadata} theme={theme} isPremium preview compact={mode === "mobile"} />
              ) : link.type === "review" ? (
                <ReviewBlock key={link.id} linkId={link.id} title={link.title} url={link.url ?? null} theme={theme} preview compact={mode === "mobile"} />
              ) : link.type === "payment" ? (
                <PaymentBlock key={link.id} linkId={link.id} title={link.title} url={link.url ?? null} theme={theme} preview compact={mode === "mobile"} />
              ) : link.type === "contact" ? (
                <div key={link.id} className="space-y-1.5">
                  {hasQuickActions(link.metadata) && (() => {
                    const contact = parseContactData(link.metadata);
                    const address = links.find((l) => l.type === "address");
                    return (
                      <ContactActions
                        phone={contact.phone || (address ? parseAddressData(address.metadata).phone : "")}
                        email={contact.email}
                        theme={theme}
                        preview
                        compact={mode === "mobile"}
                      />
                    );
                  })()}
                  <div
                    className={`lb-btn relative w-full rounded-xl px-4 py-3 ${mode === "mobile" ? "text-xs" : "text-sm"} font-medium flex items-center justify-center ${theme.button} ${theme.buttonText}`}
                  >
                    <svg className="absolute left-3 w-4 h-4 opacity-70" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden>
                      <path d={CONTACT_ICON_PATH} />
                    </svg>
                    {link.title}
                  </div>
                </div>
              ) : link.type === "separator" ? (
                <div key={link.id} className={`flex items-center gap-2 py-0.5 ${theme.subtext} ${customTheme?.bgImage ? "" : "opacity-60"}`}>
                  <div className="flex-1 h-px bg-current opacity-40" />
                  {link.title && (
                    <span className="text-[10px] font-medium uppercase tracking-wider whitespace-nowrap">
                      {link.title}
                    </span>
                  )}
                  <div className="flex-1 h-px bg-current opacity-40" />
                </div>
              ) : (() => {
                  const video = link.showPreview && link.url ? getVideoInfo(link.url) : null;
                  if (video) {
                    const previewMode = (link.metadata as { previewMode?: string } | null)?.previewMode;
                    if (previewMode === "thumbnail") {
                      return (
                        <div
                          key={link.id}
                          className={`w-full rounded-lg overflow-hidden flex items-center ${theme.button} ${theme.buttonText}`}
                        >
                          <div className="w-8 h-8 shrink-0 overflow-hidden flex items-center justify-center">
                            {video.thumbnailUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={video.thumbnailUrl} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <svg className="w-3 h-3 opacity-60" fill="currentColor" viewBox="0 0 24 24">
                                <polygon points="5 3 19 12 5 21 5 3" />
                              </svg>
                            )}
                          </div>
                          <span className={`flex-1 text-center px-2 ${mode === "mobile" ? "text-[10px]" : "text-xs"} font-medium truncate`}>
                            {link.title}
                          </span>
                          <div className="w-8 shrink-0" />
                        </div>
                      );
                    }
                    return (
                      <div key={link.id} className="space-y-1">
                        {link.title && (
                          <p className={`text-[10px] font-medium uppercase tracking-wider text-center ${theme.subtext} opacity-70`}>
                            {link.title}
                          </p>
                        )}
                        {video.thumbnailUrl ? (
                          <div className="relative aspect-video rounded-lg overflow-hidden">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={video.thumbnailUrl} alt={link.title} className="w-full h-full object-cover" />
                            <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                              <div className="w-8 h-8 rounded-full bg-white/90 flex items-center justify-center">
                                <svg className="w-3 h-3 text-gray-800 translate-x-0.5" fill="currentColor" viewBox="0 0 24 24">
                                  <polygon points="5 3 19 12 5 21 5 3" />
                                </svg>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className={`aspect-video rounded-lg flex items-center justify-center ${theme.card}`}>
                            <svg className="w-6 h-6 opacity-40" fill="currentColor" viewBox="0 0 24 24">
                              <polygon points="5 3 19 12 5 21 5 3" />
                            </svg>
                          </div>
                        )}
                      </div>
                    );
                  }
                  const audioInfo = link.showPreview && link.url ? getAudioInfo(link.url) : null;
                  if (audioInfo) {
                    const audioPreviewMode = (link.metadata as { previewMode?: string } | null)?.previewMode;
                    if (audioPreviewMode === "thumbnail") {
                      return (
                        <div
                          key={link.id}
                          className={`w-full rounded-lg overflow-hidden flex items-center ${theme.button} ${theme.buttonText}`}
                        >
                          <div className="w-8 h-8 shrink-0 overflow-hidden flex items-center justify-center">
                            {(() => {
                              const svcFavicon = getFaviconUrl(link.url);
                              return svcFavicon ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={svcFavicon} alt="" className="w-full h-full object-contain p-0.5" />
                              ) : (
                                <svg className="w-3 h-3 opacity-60" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                                  <path d="M9 18V5l12-2v13" strokeLinecap="round" strokeLinejoin="round" />
                                  <circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" />
                                </svg>
                              );
                            })()}
                          </div>
                          <span className={`flex-1 text-center px-2 ${mode === "mobile" ? "text-[10px]" : "text-xs"} font-medium truncate`}>
                            {link.title}
                          </span>
                          <div className="w-8 shrink-0" />
                        </div>
                      );
                    }
                    return (
                      <div key={link.id} className="space-y-1">
                        {link.title && (
                          <p className={`text-[10px] font-medium uppercase tracking-wider text-center ${theme.subtext} opacity-70`}>
                            {link.title}
                          </p>
                        )}
                        <div className={`relative w-full aspect-square rounded-lg overflow-hidden flex items-center justify-center ${theme.card}`}>
                          <svg className={`w-8 h-8 opacity-20 ${theme.text}`} fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                            <path d="M9 18V5l12-2v13" strokeLinecap="round" strokeLinejoin="round" />
                            <circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" />
                          </svg>
                          <div className={`absolute bottom-0 inset-x-0 px-2 py-1.5 bg-gradient-to-t from-black/50 to-transparent`}>
                            <span className="text-white text-[9px] font-medium">{AUDIO_PROVIDER_LABELS[audioInfo.provider]}</span>
                          </div>
                        </div>
                      </div>
                    );
                  }
                  const desc = (link.metadata as { description?: string } | null)?.description;
                  const favicon = link.iconUrl || getFaviconUrl(link.url);
                  return (
                    <div key={link.id} className={desc ? "space-y-0.5" : ""}>
                      {desc && (
                        <p className={`text-[9px] text-center px-1 ${theme.subtext} opacity-70 leading-tight`}>{desc}</p>
                      )}
                      <div
                        className={`lb-btn relative w-full rounded-xl ${link.iconUrl || isPdfUrl(link.url) ? "px-12 min-h-11" : "px-4"} py-3 ${mode === "mobile" ? "text-xs" : "text-sm"} font-medium flex items-center justify-center text-center ${isFeaturedLink(link) ? `lb-featured ${theme.featured}` : `${theme.button} ${theme.buttonText}`}`}
                      >
                        {!link.iconUrl && isPdfUrl(link.url) ? (
                          <PdfIcon className="absolute left-1 top-1/2 -translate-y-1/2 w-9 h-9" />
                        ) : favicon ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={favicon}
                            alt=""
                            aria-hidden
                            className={link.iconUrl ? "absolute left-1 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg object-cover" : "absolute left-3 w-4 h-4 rounded object-contain"}
                            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
                          />
                        ) : null}
                        {link.title}
                      </div>
                    </div>
                  );
                })()
  );

  const screen = (
    <div
      className={`h-full overflow-y-auto overscroll-contain ${theme.bg} ${PAGE_FONT_CLASS[pageStyle.fontFamily]}`}
      data-btn-shape={pageStyle.buttonShape}
      data-btn-shadow={pageStyle.buttonShadow}
      style={{
        scrollbarWidth: "none",
        ...(theme.id === "custom" && customTheme ? buildCustomThemeVars(customTheme) : {}),
      } as React.CSSProperties}
    >
      <div className={`mx-auto space-y-6 ${mode === "mobile" ? "px-3 pt-14 pb-10" : "px-10 pt-10 pb-10"} max-w-sm`}>
        <div className={`text-center space-y-2 ${customTheme?.bgImage ? "cc-card rounded-2xl px-4 py-6" : ""}`}>
          {avatarUrl ? (
            <Avatar src={avatarUrl} alt={name} size={avatarSize * 0.5} crop={avatarCrop} className="mx-auto" />
          ) : (
            <div
              style={{ width: avatarSize * 0.5, height: avatarSize * 0.5 }}
              className={`rounded-full mx-auto flex items-center justify-center font-bold opacity-20 text-xl ${theme.card}`}
            >
              {name.charAt(0).toUpperCase()}
            </div>
          )}
          <p className={`${mode === "mobile" ? "text-sm" : "text-base"} font-bold ${theme.text}`}>{name}</p>
          {tagline && (
            <p className={`${mode === "mobile" ? "text-xs" : "text-sm"} font-medium ${theme.subtext}`}>{tagline}</p>
          )}
          {bio && (
            <div className={mode === "mobile" ? "text-xs" : "text-sm"}>
              <MarkdownBio content={bio} textClass={theme.text} subtextClass={theme.subtext} />
            </div>
          )}
        </div>

        <div className="space-y-2">
          {links.length > 0 ? (
            groupLinksIntoRows(links.filter(l => l.enabled !== false), isPlainLink).map((row) =>
              row.kind === "grid" ? (
                <div key={row.links[0].id} className={`grid ${row.columns === 3 ? "grid-cols-3 gap-1" : "grid-cols-2 gap-1.5"}`}>
                  {row.links.map((link) => {
                    const favicon = link.type === "contact" ? null : link.iconUrl || getFaviconUrl(link.url);
                    return (
                      <div
                        key={link.id}
                        className={`lb-btn h-full rounded-xl ${row.columns === 3 ? "px-1" : "px-2"} py-2.5 ${mode === "mobile" ? "text-[10px]" : "text-xs"} font-medium flex flex-col items-center justify-center gap-1 text-center break-words hyphens-auto ${theme.button} ${theme.buttonText}`}
                      >
                        {link.type === "contact" ? (
                          <svg className="w-4 h-4 opacity-70" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden>
                            <path d={CONTACT_ICON_PATH} />
                          </svg>
                        ) : !link.iconUrl && isPdfUrl(link.url) ? (
                          <PdfIcon className="w-9 h-9" />
                        ) : favicon ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={favicon} alt="" aria-hidden className={link.iconUrl ? "w-9 h-9 rounded-lg object-cover" : "w-4 h-4 rounded object-contain"} onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
                        ) : null}
                        <span className="min-w-0 max-w-full">{link.title}</span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                renderBlock(row.link)
              )
            )
          ) : (
            <div className={`w-full rounded-xl px-4 py-3 text-xs font-medium text-center opacity-30 ${theme.button} ${theme.buttonText}`}>
              Vos liens ici
            </div>
          )}
        </div>

        <p className={`text-center text-xs opacity-40 ${theme.subtext}`}>liens.app</p>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col items-center gap-3">
      {/* Toggle mobile / desktop */}
      <div className={`${phoneOnly ? "hidden" : "flex"} items-center gap-1 bg-gray-100 rounded-lg p-1`}>
        <button
          type="button"
          onClick={() => setMode("mobile")}
          title="Vue mobile"
          className={`rounded-md p-1.5 transition-colors ${
            mode === "mobile" ? "bg-white shadow text-gray-900" : "text-gray-400 hover:text-gray-600"
          }`}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <rect x="5" y="2" width="14" height="20" rx="2" />
            <circle cx="12" cy="17.5" r="0.5" fill="currentColor" strokeWidth="0" />
          </svg>
        </button>
        <button
          type="button"
          onClick={() => setMode("desktop")}
          title="Vue bureau"
          className={`rounded-md p-1.5 transition-colors ${
            mode === "desktop" ? "bg-white shadow text-gray-900" : "text-gray-400 hover:text-gray-600"
          }`}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <rect x="2" y="3" width="20" height="14" rx="2" />
            <path d="M8 21h8M12 17v4" />
          </svg>
        </button>
      </div>

      {mode === "mobile" ? (
        /* ── Phone frame ─────────────────────────────────────────────── */
        <div className="relative w-64 rounded-[2.5rem] border-[6px] border-gray-800 shadow-2xl overflow-hidden bg-gray-800">
          {/* notch */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-20 h-5 bg-gray-800 rounded-b-xl z-10" />
          <div className="h-[540px]">{screen}</div>
        </div>
      ) : (
        /* ── Browser frame ───────────────────────────────────────────── */
        <div className="w-[420px] rounded-xl border border-gray-200 shadow-2xl overflow-hidden">
          {/* chrome */}
          <div className="bg-gray-100 border-b border-gray-200 px-3 py-2 flex items-center gap-2">
            <div className="flex gap-1.5 shrink-0">
              <div className="w-3 h-3 rounded-full bg-red-400" />
              <div className="w-3 h-3 rounded-full bg-yellow-400" />
              <div className="w-3 h-3 rounded-full bg-green-400" />
            </div>
            <div className="flex-1 min-w-0 bg-white rounded-md px-3 py-1 text-xs text-gray-400 font-mono truncate">
              {buildProfileUrl(appUrl, username, isMultiTenant)}
            </div>
          </div>
          <div className="h-[600px]">{screen}</div>
        </div>
      )}
    </div>
  );
}
