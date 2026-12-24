import type React from "react";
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
import { MenuBlock } from "./MenuBlock";
import { EventsBlock } from "./EventsBlock";
import { ContactFormBlock } from "./ContactFormBlock";
import { ShareButton } from "./ShareButton";
import { Avatar } from "./Avatar";
import { BookingBlock } from "./BookingBlock";
import { ReviewBlock } from "./ReviewBlock";
import { PaymentBlock } from "./PaymentBlock";
import { TextBlock } from "./TextBlock";
import { groupLinksIntoRows } from "@/lib/link-grid";
import { cropFromUser } from "@/lib/avatar-crop";
import { getVideoInfo } from "@/lib/video";
import { getAudioInfo } from "@/lib/audio";
import { getFaviconUrl } from "@/lib/favicon";
import { ProfileTracker } from "./ProfileTracker";
import { getAppUrl } from "@/lib/app-url";
import { LinkFavicon } from "./LinkFavicon";
import { PdfIcon, isPdfUrl } from "./PdfIcon";
import { DEFAULT_PAGE_STYLE, type PageStyle } from "@/lib/page-style";
import { PAGE_FONT_CLASS } from "@/lib/page-fonts";
import { CONTACT_ICON_PATH, buildVCard, hasQuickActions, parseContactData } from "@/lib/contact";
import { ContactActions } from "./ContactActions";
import { isFeaturedLink } from "@/lib/featured-link";
import { hasLegalNotice, legalNoticeUrl } from "@/lib/legal-notice";
import { useTranslations } from "next-intl";
import { parseAddressData } from "@/lib/address";
import { isPremiumBlock } from "@/lib/demo-profiles";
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

/**
 * Simple link buttons and the "save contact" button: the blocks a separator can lay out in columns.
 * A featured link and a contact block with its Call/Write buttons always take the full width.
 */
function isPlainLink(link: Link): boolean {
  if (link.type === "contact") return !hasQuickActions(link.metadata);
  if (link.type !== "link" || isFeaturedLink(link)) return false;
  return !(link.showPreview && link.url && (getVideoInfo(link.url) || getAudioInfo(link.url)));
}

interface User {
  username: string;
  displayName: string | null;
  tagline: string | null;
  bio: string | null;
  avatarUrl: string | null;
  avatarSize: number;
  avatarZoom?: number;
  avatarPosX?: number;
  avatarPosY?: number;
  theme: string;
  /** Premium only: keep the "liens.app" footer (always shown on free pages). */
  showBranding?: boolean;
  /** Legal notice (lib/legal-notice.ts): linked at the bottom once filled in. */
  legalNotice?: unknown;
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
  /** Premium: button shape/shadow and font. */
  pageStyle?: PageStyle;
  /** Example page of the landing: nothing is tracked or sent, Premium blocks get a star. */
  demo?: boolean;
}

export function ProfilePage({ user, theme, isPremium, appUrl, profileUrl, customTheme, pageStyle = DEFAULT_PAGE_STYLE, demo = false }: Props) {
  const t = useTranslations("profile");
  // Button colours of a link: inverted theme colours when it is featured.
  const btn = (link: Link) =>
    isFeaturedLink(link) ? `lb-featured ${theme.featured}` : `${theme.button} ${theme.buttonText} ${theme.buttonHover}`;
  const addressPhone = () => {
    const address = user.links.find((l) => l.type === "address");
    return address ? parseAddressData(address.metadata).phone : "";
  };
  // Server component: only the tracker and interactive blocks ship JS to visitors.
  // Links are real <a> elements; clicks are counted by ProfileTracker (data-track).
  const linkProps = (link: { id: string; url: string | null }) => ({
    href: link.url ?? undefined,
    target: "_blank",
    rel: "noopener noreferrer nofollow ugc",
    "data-track": link.id,
  });

  // Example pages have no saved block: the contact card is built into the link itself.
  const vcardHref = (link: Link) => {
    if (!demo) return `/api/vcard/${link.id}`;
    const address = user.links.find((l) => l.type === "address");
    const vcard = buildVCard({
      contact: parseContactData(link.metadata),
      fallbackName: user.displayName ?? user.username,
      profileUrl,
      address: address ? parseAddressData(address.metadata) : null,
      note: user.tagline,
    });
    return `data:text/vcard;charset=utf-8,${encodeURIComponent(vcard)}`;
  };

  const premiumStar = (
    <span
      className="pointer-events-none absolute -top-2 -right-2 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-xs text-white shadow ring-2 ring-white/80"
      title="Premium"
      aria-label="Premium"
    >
      ★
    </span>
  );

  const renderBlock = (link: Link) => {
    const block = renderBlockContent(link);
    if (!demo || !block || !isPremiumBlock(link)) return block;
    return <div key={link.id} className="relative">{block}{premiumStar}</div>;
  };

  const renderBlockContent = (link: Link) => (
            link.type === "text" ? (
              <TextBlock key={link.id} title={link.title} metadata={link.metadata} theme={theme} />
            ) : link.type === "hours" ? (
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
                  linkId={link.id}
                />
              ) : null
            ) : link.type === "announcement" ? (
              isPremium ? <AnnouncementBlock key={link.id} title={link.title} metadata={link.metadata} theme={theme} /> : null
            ) : link.type === "menu" ? (
              isPremium ? <MenuBlock key={link.id} id={link.id} title={link.title} metadata={link.metadata} theme={theme} /> : null
            ) : link.type === "form" ? (
              isPremium ? <ContactFormBlock key={link.id} linkId={link.id} title={link.title} metadata={link.metadata} theme={theme} ownerName={user.displayName ?? user.username} demo={demo} /> : null
            ) : link.type === "events" ? (
              isPremium ? <EventsBlock key={link.id} linkId={link.id} title={link.title} metadata={link.metadata} theme={theme} /> : null
            ) : link.type === "booking" ? (
              <BookingBlock key={link.id} linkId={link.id} title={link.title} url={link.url} metadata={link.metadata} theme={theme} isPremium={isPremium} />
            ) : link.type === "review" ? (
              <ReviewBlock key={link.id} linkId={link.id} title={link.title} url={link.url} theme={theme} />
            ) : link.type === "payment" ? (
              <PaymentBlock key={link.id} linkId={link.id} title={link.title} url={link.url} theme={theme} />
            ) : link.type === "contact" ? (
              (() => {
                const card = (
                  <a
                    key={link.id}
                    href={vcardHref(link)}
                    download={demo ? `${user.username}.vcf` : true}
                    data-track={link.id}
                    className={`lb-btn relative w-full rounded-xl px-12 py-4 text-sm font-medium flex items-center justify-center text-center transition-all ${theme.button} ${theme.buttonText} ${theme.buttonHover}`}
                  >
                    <svg className="absolute left-4 w-5 h-5 opacity-70" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden>
                      <path d={CONTACT_ICON_PATH} />
                    </svg>
                    {link.title}
                  </a>
                );
                if (!hasQuickActions(link.metadata)) return card;
                const contact = parseContactData(link.metadata);
                return (
                  <div key={link.id} className="space-y-2.5">
                    <ContactActions phone={contact.phone || addressPhone()} email={contact.email} theme={theme} linkId={demo ? undefined : link.id} />
                    {card}
                  </div>
                );
              })()
            ) : link.type === "separator" ? (
              <div key={link.id} className={`flex items-center ${link.title ? "gap-3" : ""} py-1 ${theme.subtext} ${customTheme?.bgImage ? "" : "opacity-60"}`}>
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
                <a
                  key={link.id}
                  {...linkProps(link)}
                  className={`lb-btn w-full rounded-xl overflow-hidden flex items-center transition-all ${theme.button} ${theme.buttonText} ${theme.buttonHover}`}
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
                </a>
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
                <a
                  key={link.id}
                  {...linkProps(link)}
                  className={`lb-btn w-full rounded-xl overflow-hidden flex items-center transition-all ${theme.button} ${theme.buttonText} ${theme.buttonHover}`}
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
                </a>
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
                    <a
                      {...linkProps(link)}
                      className={`lb-btn relative w-full rounded-xl ${link.iconUrl || isPdfUrl(link.url) ? "px-16 min-h-14" : "px-5"} py-4 text-sm font-medium transition-all flex items-center justify-center text-center ${btn(link)}`}
                    >
                      {link.iconUrl ? (
                        /* Thumbnail chosen for the link (e.g. imported from Linktree): shown large. */
                        <LinkFavicon src={link.iconUrl} className="absolute left-1.5 top-1/2 -translate-y-1/2 w-11 h-11 rounded-lg object-cover" />
                      ) : isPdfUrl(link.url) ? (
                        <PdfIcon className="absolute left-1.5 top-1/2 -translate-y-1/2 w-11 h-11" />
                      ) : favicon ? (
                        <LinkFavicon src={favicon} className="absolute left-4 w-5 h-5 rounded object-contain" />
                      ) : null}
                      {link.title}
                    </a>
                  </div>
                );
              })()
            )
  );

  return (
    <main
      className={`relative min-h-screen ${theme.bg} py-16 px-4 ${PAGE_FONT_CLASS[pageStyle.fontFamily]}`}
      data-btn-shape={pageStyle.buttonShape}
      data-btn-shadow={pageStyle.buttonShadow}
      style={customTheme ? buildCustomThemeVars(customTheme) as React.CSSProperties : undefined}
    >
      {!demo && <ProfileTracker username={user.username} appUrl={getAppUrl()} />}
      <ShareButton profileUrl={profileUrl} name={user.displayName ?? user.username} theme={theme} />
      <div className="w-full max-w-xl md:max-w-2xl mx-auto space-y-8">
        {/* Header */}
        <div className={`text-center space-y-3 ${customTheme?.bgImage ? "cc-card rounded-2xl px-6 py-8" : ""}`}>
          {user.avatarUrl && (
            <Avatar
              src={user.avatarUrl}
              alt={user.displayName ?? user.username}
              size={user.avatarSize}
              crop={cropFromUser(user)}
              className="mx-auto"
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
          {groupLinksIntoRows(user.links, isPlainLink).map((row) =>
            row.kind === "grid" ? (
              <div
                key={row.links[0].id}
                className={`grid grid-cols-2 ${row.columns === 3 ? "gap-2 min-[360px]:grid-cols-3" : "gap-2.5"}`}
              >
                {row.links.map((link) => {
                  if (link.type === "contact") {
                    return (
                      <a
                        key={link.id}
                        href={vcardHref(link)}
                        download={demo ? `${user.username}.vcf` : true}
                        data-track={link.id}
                        className={`lb-btn h-full rounded-xl ${row.columns === 3 ? "px-1.5 text-[13px] sm:text-sm" : "px-3 text-sm"} py-3.5 font-medium transition-all flex flex-col items-center justify-center gap-1.5 text-center break-words hyphens-auto ${theme.button} ${theme.buttonText} ${theme.buttonHover}`}
                      >
                        <svg className="w-6 h-6 opacity-70" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden>
                          <path d={CONTACT_ICON_PATH} />
                        </svg>
                        <span className="min-w-0 max-w-full">{link.title}</span>
                      </a>
                    );
                  }
                  const favicon = link.iconUrl || getFaviconUrl(link.url);
                  const desc = (link.metadata as { description?: string } | null)?.description;
                  return (
                    <a
                      key={link.id}
                      {...linkProps(link)}
                      title={desc || undefined}
                      className={`lb-btn h-full rounded-xl ${row.columns === 3 ? "px-1.5 text-[13px] sm:text-sm" : "px-3 text-sm"} py-3.5 font-medium transition-all flex flex-col items-center justify-center gap-1.5 text-center break-words hyphens-auto ${theme.button} ${theme.buttonText} ${theme.buttonHover}`}
                    >
                      {!link.iconUrl && isPdfUrl(link.url) ? <PdfIcon className="w-12 h-12" /> : favicon ? <LinkFavicon src={favicon} className={link.iconUrl ? "w-12 h-12 rounded-lg object-cover" : "w-6 h-6 rounded object-contain"} /> : null}
                      <span className="min-w-0 max-w-full">{link.title}</span>
                    </a>
                  );
                })}
              </div>
            ) : (
              renderBlock(row.link)
            )
          )}
        </div>

        {/* Footer */}
        {!demo && hasLegalNotice(user.legalNotice) && (
          <p className="text-center">
            <a
              href={legalNoticeUrl(profileUrl)}
              className={`text-xs ${theme.subtext} opacity-60 hover:opacity-100 hover:underline transition-opacity`}
            >
              {t("legalNotice")}
            </a>
          </p>
        )}
        {(!isPremium || user.showBranding) && (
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
