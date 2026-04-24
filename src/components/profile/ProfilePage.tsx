"use client";

import Image from "next/image";
import type { Theme } from "@/lib/themes";
import { MarkdownBio } from "./MarkdownBio";

interface Link {
  id: string;
  title: string;
  url: string;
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
  async function handleClick(linkId: string, url: string) {
    // Fire-and-forget tracking
    fetch(`/api/track/${linkId}`, { method: "POST" }).catch(() => {});
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <main className={`min-h-screen ${theme.bg} py-16 px-4`}>
      <div className="max-w-sm mx-auto space-y-8">
        {/* Header */}
        <div className="text-center space-y-3">
          {user.avatarUrl && (
            <Image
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

        {/* Links */}
        <div className="space-y-3">
          {user.links.map((link) => (
            <button
              key={link.id}
              onClick={() => handleClick(link.id, link.url)}
              className={`w-full rounded-xl px-5 py-4 text-sm font-medium transition-all ${theme.button} ${theme.buttonText} ${theme.buttonHover}`}
            >
              {link.title}
            </button>
          ))}
        </div>

        {/* Footer */}
        <p className={`text-center text-xs ${theme.subtext} opacity-60`}>
          liens.app
        </p>
      </div>
    </main>
  );
}
