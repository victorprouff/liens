import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { getAppUrl } from "@/lib/app-url";
import { getProfileUrl } from "@/lib/utils";
import { findUserByDomain, isCustomDomainsEnabled } from "@/lib/custom-domain";
import { PublicProfile, buildProfileMetadata } from "@/components/profile/PublicProfile";

/**
 * Public page served on a custom domain. The proxy rewrites
 * https://menu.monresto.fr/ to /custom-domain/menu.monresto.fr; the page only
 * answers when the request really came on that host.
 */

interface Props {
  params: Promise<{ host: string }>;
}

async function resolve(params: Props["params"]) {
  if (!isCustomDomainsEnabled()) return null;
  const { host } = await params;
  const hostname = decodeURIComponent(host).toLowerCase();
  const requestHost = (await headers()).get("host")?.split(":")[0].toLowerCase();
  if (requestHost !== hostname) return null;
  const user = await findUserByDomain(hostname);
  return user ? { hostname, user } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await resolve(params);
  if (!found) return {};
  const { hostname, user } = found;
  return buildProfileMetadata(user.username, {
    profileUrl: `https://${hostname}`,
    absoluteTitle: true,
    ogImageUrl: `${getAppUrl()}/${user.username}/opengraph-image`,
  });
}

export default async function CustomDomainPage({ params }: Props) {
  const found = await resolve(params);
  // Unknown host (not configured yet, or another alias of the server): send to liens.app.
  if (!found) {
    if (!isCustomDomainsEnabled()) notFound();
    redirect(getAppUrl());
  }
  const { hostname, user } = found;
  // Premium ended: the page goes back to its liens.app address.
  if (!user.isPremium) redirect(getProfileUrl(user.username));

  return <PublicProfile username={user.username} profileUrl={`https://${hostname}`} />;
}
