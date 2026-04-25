import { db } from "@/lib/db";
import { notFound } from "next/navigation";
import { getTheme } from "@/lib/themes";
import { ProfilePage } from "@/components/profile/ProfilePage";
import type { Metadata } from "next";

interface Props {
  params: Promise<{ username: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  const user = await db.user.findUnique({
    where: { username, isActive: true },
    select: { displayName: true, bio: true },
  });
  if (!user) return { title: "Page introuvable" };
  return {
    title: user.displayName ?? username,
    description: user.bio ?? undefined,
  };
}

export default async function UserPage({ params }: Props) {
  const { username } = await params;

  const user = await db.user.findUnique({
    where: { username, isActive: true },
    select: {
      username: true,
      displayName: true,
      tagline: true,
      bio: true,
      avatarUrl: true,
      theme: true,
      links: {
        where: { enabled: true },
        orderBy: { position: "asc" },
        select: { id: true, type: true, title: true, url: true, showPreview: true, iconUrl: true },
      },
    },
  });

  if (!user) notFound();

  const theme = getTheme(user.theme);

  return <ProfilePage user={user} theme={theme} />;
}
