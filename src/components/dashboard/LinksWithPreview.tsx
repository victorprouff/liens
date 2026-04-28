"use client";

import { useCallback, useState } from "react";
import { LinkList } from "./LinkList";
import { ProfilePreview } from "./ProfilePreview";
import { getTheme } from "@/lib/themes";
import type { Link } from "@prisma/client";

type LinkWithClicks = Link & { _count: { clicks: number } };

interface User {
  username: string;
  displayName: string | null;
  tagline: string | null;
  bio: string | null;
  avatarUrl: string | null;
  avatarSize: number;
  theme: string;
}

interface Props {
  initialLinks: LinkWithClicks[];
  user: User;
  appUrl: string;
}

export function LinksWithPreview({ initialLinks, user, appUrl }: Props) {
  const [previewLinks, setPreviewLinks] = useState(
    initialLinks.map(({ id, type, title, url, enabled, showPreview, metadata }) => ({
      id, type, title, url, enabled, showPreview, metadata,
    }))
  );

  const handleLinksChange = useCallback((links: LinkWithClicks[]) => {
    setPreviewLinks(
      links.map(({ id, type, title, url, enabled, showPreview, metadata }) => ({
        id, type, title, url, enabled, showPreview, metadata,
      }))
    );
  }, []);

  return (
    <div className="flex gap-10 items-start">
      <div className="flex-1 min-w-0">
        <LinkList
          initialLinks={initialLinks}
          userId={user.username}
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
          theme={getTheme(user.theme)}
          links={previewLinks}
          appUrl={appUrl}
        />
      </div>
    </div>
  );
}
