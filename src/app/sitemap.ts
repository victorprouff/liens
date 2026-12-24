import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { ONLINE_ACCOUNT } from "@/lib/email-check";
import { getProfileUrl } from "@/lib/utils";
import { getAppUrl } from "@/lib/app-url";
import { SEO_PAGES } from "@/lib/seo-pages";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const appUrl = getAppUrl();
  const isMultiTenant = process.env.MULTI_TENANT === "true";

  const users = await db.user.findMany({
    where: { ...ONLINE_ACCOUNT, links: { some: { isExample: false } } },
    select: { username: true, updatedAt: true },
  });

  return [
    ...(isMultiTenant
      ? [
          { url: appUrl, lastModified: new Date(), changeFrequency: "weekly" as const, priority: 1 },
          { url: `${appUrl}/premium`, lastModified: new Date(), changeFrequency: "monthly" as const, priority: 0.7 },
          ...SEO_PAGES.map((p) => ({
            url: `${appUrl}/${p.path}`,
            lastModified: new Date(),
            changeFrequency: "monthly" as const,
            priority: 0.9,
          })),
          { url: `${appUrl}/terms`, lastModified: new Date(), changeFrequency: "yearly" as const, priority: 0.2 },
          { url: `${appUrl}/docs/api`, lastModified: new Date(), changeFrequency: "monthly" as const, priority: 0.5 },
          { url: `${appUrl}/refund`, lastModified: new Date(), changeFrequency: "yearly" as const, priority: 0.2 },
        ]
      : []),
    { url: `${appUrl}/legal`, lastModified: new Date(), changeFrequency: "yearly" as const, priority: 0.2 },
    { url: `${appUrl}/privacy`, lastModified: new Date(), changeFrequency: "yearly" as const, priority: 0.3 },
    ...users.map((u) => ({
      url: getProfileUrl(u.username),
      lastModified: u.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];
}
