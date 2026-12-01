import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PRO_PAGES, getProPage } from "@/lib/seo-pages";
import { SeoLanding, assertSeoPagesEnabled, seoMetadata } from "@/components/site/SeoLanding";

interface Props {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return PRO_PAGES.map((p) => ({ slug: p.path.replace("pour/", "") }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = getProPage((await params).slug);
  return page ? seoMetadata(page) : {};
}

export default async function ProLandingPage({ params }: Props) {
  assertSeoPagesEnabled();
  const page = getProPage((await params).slug);
  if (!page) notFound();
  return <SeoLanding page={page} />;
}
