import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getAppUrl } from "@/lib/app-url";
import { getProfileUrl } from "@/lib/utils";
import { isCustomDomainsEnabled } from "@/lib/custom-domain";
import { legalNoticeUrl } from "@/lib/legal-notice";
import { LegalNoticePage, buildLegalNoticeMetadata } from "@/components/profile/LegalNoticePage";
import { resolveCustomDomain } from "../resolve";

/** Legal notice of a page served on a custom domain (menu.monresto.fr/mentions-legales). */

interface Props {
  params: Promise<{ host: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await resolveCustomDomain(params);
  if (!found) return {};
  return buildLegalNoticeMetadata(found.user.username, `https://${found.hostname}`);
}

export default async function CustomDomainLegalNoticePage({ params }: Props) {
  const found = await resolveCustomDomain(params);
  if (!found) {
    if (!isCustomDomainsEnabled()) notFound();
    redirect(getAppUrl());
  }
  const { hostname, user } = found;
  if (!user.isPremium) redirect(legalNoticeUrl(getProfileUrl(user.username)));

  return <LegalNoticePage username={user.username} profileUrl={`https://${hostname}`} />;
}
