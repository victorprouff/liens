import type { User, Link, Click } from "@prisma/client";

export type { User, Link, Click };

export type PublicUser = Pick<User, "username" | "displayName" | "bio" | "avatarUrl" | "theme">;

export type PublicLink = Pick<Link, "id" | "title" | "url" | "position" | "enabled" | "iconUrl">;

export type LinkWithClicks = Link & { _count: { clicks: number } };

export interface DashboardData {
  user: User;
  links: LinkWithClicks[];
}

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      email: string;
      username: string;
      name?: string | null;
      image?: string | null;
    };
  }
}
