import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import { db } from "@/lib/db";
import { getProfileUrl } from "@/lib/utils";
import { getActiveDomain } from "@/lib/custom-domain";
import { PublicProfile, buildProfileMetadata } from "@/components/profile/PublicProfile";

interface Props {
  params: Promise<{ username: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  const user = await db.user.findUnique({ where: { username }, select: { id: true } });
  const domain = user ? await getActiveDomain(user.id) : null;
  return buildProfileMetadata(username, { profileUrl: domain ? `https://${domain}` : getProfileUrl(username) });
}

export default async function UserPage({ params, searchParams }: Props) {
  const { username } = await params;

  // A page with an active custom domain lives there: old links and printed QR codes follow.
  const user = await db.user.findUnique({ where: { username, isActive: true }, select: { id: true } });
  const domain = user ? await getActiveDomain(user.id) : null;
  if (domain) {
    const src = (await searchParams).src;
    permanentRedirect(`https://${domain}/${typeof src === "string" ? `?src=${encodeURIComponent(src)}` : ""}`);
  }

  return <PublicProfile username={username} profileUrl={getProfileUrl(username)} />;
}
