"use client";

import { useCallback, useRef, useState } from "react";
import { cropFromUser } from "@/lib/avatar-crop";
import { LinkList } from "./LinkList";
import { ProfilePreview } from "./ProfilePreview";
import { parsePageStyle, DEFAULT_PAGE_STYLE } from "@/lib/page-style";
import { getTheme, type CustomThemeData } from "@/lib/themes";
import { useTranslations } from "next-intl";
import type { Link } from "@prisma/client";
import { isExampleBlock, isHiddenFromVisitors } from "@/lib/example-blocks";
import { deleteExampleBlocksAction } from "@/app/dashboard/links/actions";

type LinkWithClicks = Link & { _count: { clicks: number } };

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
  customBgColor?: string | null;
  customBgImage?: string | null;
  customTextColor?: string | null;
  customButtonColor?: string | null;
  customButtonTextColor?: string | null;
  customCss?: string | null;
  buttonShape?: string;
  buttonShadow?: string;
  fontFamily?: string;
}

interface Props {
  initialLinks: LinkWithClicks[];
  user: User;
  appUrl: string;
  initialHasExampleLinks: boolean;
  isPremium: boolean;
}

export function LinksWithPreview({ initialLinks, user, appUrl, initialHasExampleLinks, isPremium }: Props) {
  const t = useTranslations("links");
  const [hasExampleLinks, setHasExampleLinks] = useState(initialHasExampleLinks);
  const [previewLinks, setPreviewLinks] = useState(
    initialLinks.filter((l) => !isHiddenFromVisitors(l)).map(({ id, type, title, url, enabled, showPreview, metadata }) => ({
      id, type, title, url, enabled, showPreview, metadata,
    }))
  );
  // The list keeps its own state: it is restarted (new key) once the examples are gone.
  const currentLinks = useRef(initialLinks);
  const [list, setList] = useState({ key: 0, links: initialLinks });
  const [deleting, setDeleting] = useState(false);

  const handleLinksChange = useCallback((links: LinkWithClicks[]) => {
    currentLinks.current = links;
    setPreviewLinks(
      links.filter((l) => !isHiddenFromVisitors(l)).map(({ id, type, title, url, enabled, showPreview, metadata }) => ({
        id, type, title, url, enabled, showPreview, metadata,
      }))
    );
    if (!links.some(isExampleBlock)) setHasExampleLinks(false);
  }, []);

  async function handleDeleteExamples() {
    setDeleting(true);
    try {
      const removed = new Set(await deleteExampleBlocksAction());
      const links = currentLinks.current.filter((l) => !removed.has(l.id));
      setList((prev) => ({ key: prev.key + 1, links }));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex gap-10 items-start">
      <div className="flex-1 min-w-0 space-y-4">
        {hasExampleLinks && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-4 py-3">
            <p className="text-sm text-amber-800 dark:text-amber-300">{t("exampleBanner")}</p>
            <button
              type="button"
              disabled={deleting}
              onClick={handleDeleteExamples}
              className="shrink-0 text-xs font-medium text-amber-700 dark:text-amber-400 hover:text-amber-900 dark:hover:text-amber-200 transition-colors"
            >
              {t("exampleBannerDelete")}
            </button>
          </div>
        )}
        <LinkList
          key={list.key}
          initialLinks={list.links}
          userId={user.username}
          isPremium={isPremium}
          onLinksChange={handleLinksChange}
        />
      </div>

      <div className="hidden lg:block sticky top-8">
        <ProfilePreview
          username={user.username}
          displayName={user.displayName ?? ""}
          tagline={user.tagline ?? ""}
          bio={user.bio ?? ""}
          avatarUrl={user.avatarUrl ?? ""}
          avatarSize={user.avatarSize}
          avatarCrop={cropFromUser(user)}
          theme={getTheme(user.theme)}
          pageStyle={isPremium ? parsePageStyle(user) : DEFAULT_PAGE_STYLE}
          links={previewLinks}
          appUrl={appUrl}
          customTheme={user.theme === "custom" ? {
            bgColor: user.customBgColor,
            bgImage: user.customBgImage,
            textColor: user.customTextColor,
            buttonColor: user.customButtonColor,
            buttonTextColor: user.customButtonTextColor,
            css: user.customCss,
          } as CustomThemeData : undefined}
        />
      </div>
    </div>
  );
}
