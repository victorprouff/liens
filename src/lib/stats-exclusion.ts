import { auth } from "@/lib/auth";
import { clientIp, isExcludedIp } from "@/lib/excluded-ips";

/**
 * Whether a visit, click or QR scan of a page must stay out of its owner's
 * statistics: the owner is signed in (any device), or the visitor's IP is in
 * the owner's exclusion list. Nothing about the visitor is stored.
 *
 * The sign-in check works on liens.app and its subdomains, whose pages report
 * to liens.app (lib/track-click.ts). On a custom domain the session cookie is
 * not sent, which the IP list covers.
 */
export async function isExcludedFromStats(
  headers: Headers,
  owner: { id: string; excludedIps: string[] }
): Promise<boolean> {
  if (isExcludedIp(clientIp(headers), owner.excludedIps)) return true;
  const session = await auth().catch(() => null);
  return session?.user?.id === owner.id;
}
