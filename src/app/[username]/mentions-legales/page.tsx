import type { Metadata } from "next";
import { headers } from "next/headers";
import { permanentRedirect } from "next/navigation";
import { getAppUrl } from "@/lib/app-url";
import { getPublicProfile } from "@/lib/public-profile";
import { getProfileUrl } from "@/lib/utils";
import { getActiveDomain } from "@/lib/custom-domain";
import { legalNoticeUrl } from "@/lib/legal-notice";
import { LegalNoticePage, buildLegalNoticeMetadata } from "@/components/profile/LegalNoticePage";

interface Props {
  params: Promise<{ username: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  const user = await getPublicProfile(username);
  const domain = user ? await getActiveDomain(user.id) : null;
  return buildLegalNoticeMetadata(username, domain ? `https://${domain}` : getProfileUrl(username));
}

/** Legal notice of a page: username.liens.app/mentions-legales (same rules as the page itself). */
export default async function UserLegalNoticePage({ params }: Props) {
  const { username } = await params;

  if (process.env.MULTI_TENANT === "true") {
    const host = (await headers()).get("host")?.split(":")[0].toLowerCase();
    const appHost = new URL(getAppUrl()).hostname;
    if (host === appHost || host === `www.${appHost}`) permanentRedirect(legalNoticeUrl(getProfileUrl(username)));
  }

  const user = await getPublicProfile(username);
  const domain = user ? await getActiveDomain(user.id) : null;
  if (domain) permanentRedirect(legalNoticeUrl(`https://${domain}`));

  return <LegalNoticePage username={username} profileUrl={getProfileUrl(username)} />;
}
