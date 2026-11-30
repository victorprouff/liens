import { BlockList, isIP } from "node:net";

/** Most addresses (or ranges) a page owner can exclude from statistics. */
export const MAX_EXCLUDED_IPS = 20;

/**
 * Full client IP (not anonymized), same trust model as clientIpKey in
 * lib/rate-limit.ts: X-Real-IP, else the rightmost X-Forwarded-For entry.
 * Only compared in memory with the owner's exclusion list, never stored.
 */
export function clientIp(headers: Headers): string | null {
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp && isIP(realIp)) return realIp;
  const ip = headers.get("x-forwarded-for")?.split(",").pop()?.trim();
  return ip && isIP(ip) ? ip : null;
}

/**
 * Validates one entry typed by the owner: an IPv4/IPv6 address or a CIDR
 * range ("203.0.113.0/24", "2001:db8::/64"). Returns it normalized, or null.
 */
export function normalizeExcludedIp(input: string): string | null {
  const value = input.trim().toLowerCase();
  const [addr, prefix, extra] = value.split("/");
  if (extra !== undefined || !addr) return null;
  const family = isIP(addr);
  if (!family) return null;
  if (prefix === undefined) return addr;
  if (!/^\d{1,3}$/.test(prefix)) return null;
  const bits = Number(prefix);
  const max = family === 4 ? 32 : 128;
  // Very wide ranges would hide whole operators: /16 at least for IPv4, /32 for IPv6.
  if (bits > max || bits < (family === 4 ? 16 : 32)) return null;
  return `${addr}/${bits}`;
}

/** True when the visitor's IP is in the owner's exclusion list. */
export function isExcludedIp(ip: string | null, list: string[]): boolean {
  if (!ip || list.length === 0) return false;
  const family = isIP(ip);
  if (!family) return false;
  const type = family === 4 ? "ipv4" : "ipv6";
  const blocks = new BlockList();
  for (const entry of list) {
    const [addr, prefix] = entry.split("/");
    const entryFamily = isIP(addr);
    if (!entryFamily) continue;
    const entryType = entryFamily === 4 ? "ipv4" : "ipv6";
    if (prefix === undefined) blocks.addAddress(addr, entryType);
    else blocks.addSubnet(addr, Number(prefix), entryType);
  }
  return blocks.check(ip, type);
}
