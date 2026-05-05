import { db } from "@/lib/db";

const isMultiTenant = process.env.MULTI_TENANT === "true";

/**
 * Returns true if the user has access to premium features.
 * Self-hosters always get premium (MULTI_TENANT=false).
 */
export async function getPremiumStatus(userId: string): Promise<boolean> {
  if (!isMultiTenant) return true;
  const user = await db.user.findUnique({ where: { id: userId }, select: { isPremium: true } });
  return user?.isPremium ?? false;
}

/**
 * Throws if the user doesn't have premium access.
 * Use in Server Actions and API routes that gate premium features.
 * Self-hosters always pass.
 */
export async function assertPremium(userId: string): Promise<void> {
  const ok = await getPremiumStatus(userId);
  if (!ok) throw new Error("Premium required");
}
