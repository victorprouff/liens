import type { Metadata } from "next";
import { headers } from "next/headers";
import { permanentRedirect } from "next/navigation";
import { getAppUrl } from "@/lib/app-url";
import { getPublicProfile } from "@/lib/public-profile";
import { getProfileUrl } from "@/lib/utils";
import { getActiveDomain } from "@/lib/custom-domain";
import { PublicProfile, buildProfileMetadata } from "@/components/profile/PublicProfile";

interface Props {
  params: Promise<{ username: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  const user = await getPublicProfile(username);
  const domain = user ? await getActiveDomain(user.id) : null;
  return buildProfileMetadata(username, { profileUrl: domain ? `https://${domain}` : getProfileUrl(username) });
}

export default async function UserPage({ params, searchParams }: Props) {
  const { username } = await params;

  // SaaS: a page only lives on its own subdomain, never on the app's origin
  // (its custom CSS must not share an origin with the dashboard).
  if (process.env.MULTI_TENANT === "true") {
    const host = (await headers()).get("host")?.split(":")[0].toLowerCase();
    const appHost = new URL(getAppUrl()).hostname;
    if (host === appHost || host === `www.${appHost}`) permanentRedirect(getProfileUrl(username));
  }

  // A page with an active custom domain lives there: old links and printed QR codes follow.
  const user = await getPublicProfile(username);
  const domain = user ? await getActiveDomain(user.id) : null;
  if (domain) {
    const src = (await searchParams).src;
    permanentRedirect(`https://${domain}/${typeof src === "string" ? `?src=${encodeURIComponent(src)}` : ""}`);
  }

  return <PublicProfile username={username} profileUrl={getProfileUrl(username)} />;
}
