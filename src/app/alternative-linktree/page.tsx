import type { Metadata } from "next";
import { LINKTREE_PAGE } from "@/lib/seo-pages";
import { SeoLanding, assertSeoPagesEnabled, seoMetadata } from "@/components/site/SeoLanding";

export function generateMetadata(): Metadata {
  return seoMetadata(LINKTREE_PAGE);
}

export default function AlternativeLinktreePage() {
  assertSeoPagesEnabled();
  return <SeoLanding page={LINKTREE_PAGE} />;
}
