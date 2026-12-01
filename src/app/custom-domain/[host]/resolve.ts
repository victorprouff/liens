import { headers } from "next/headers";
import { findUserByDomain, isCustomDomainsEnabled } from "@/lib/custom-domain";

/** The page owner of a custom domain, only when the request really came on that host. */
export async function resolveCustomDomain(params: Promise<{ host: string }>) {
  if (!isCustomDomainsEnabled()) return null;
  const { host } = await params;
  const hostname = decodeURIComponent(host).toLowerCase();
  const requestHost = (await headers()).get("host")?.split(":")[0].toLowerCase();
  if (requestHost !== hostname) return null;
  const user = await findUserByDomain(hostname);
  return user ? { hostname, user } : null;
}
