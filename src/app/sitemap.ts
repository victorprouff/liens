import type { MetadataRoute } from "next";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://liens.app";
  const isMultiTenant = process.env.MULTI_TENANT === "true";

  const users = await db.user.findMany({
    where: { isActive: true },
    select: { username: true, updatedAt: true },
  });

  return [
    ...(isMultiTenant
      ? [{ url: appUrl, lastModified: new Date(), priority: 1 }]
      : []),
    { url: `${appUrl}/privacy`, lastModified: new Date(), priority: 0.3 },
    ...users.map((u) => ({
      url: `${appUrl}/${u.username}`,
      lastModified: u.updatedAt,
      priority: 0.8,
    })),
  ];
}
