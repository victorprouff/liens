import { lookup } from "dns/promises";

function isPrivateIpV4(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((p) => Number.isNaN(p) || p < 0 || p > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true;                              // 0.0.0.0/8
  if (a === 10) return true;                             // 10.0.0.0/8 — RFC1918
  if (a === 100 && b >= 64 && b <= 127) return true;     // 100.64.0.0/10 — CGNAT
  if (a === 127) return true;                            // 127.0.0.0/8 — loopback
  if (a === 169 && b === 254) return true;               // 169.254.0.0/16 — link-local + cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;      // 172.16.0.0/12 — RFC1918
  if (a === 192 && b === 0) return true;                 // 192.0.0.0/24
  if (a === 192 && b === 168) return true;               // 192.168.0.0/16 — RFC1918
  if (a === 198 && b >= 18 && b <= 19) return true;      // 198.18.0.0/15 — benchmark
  if (a >= 224) return true;                             // 224.0.0.0/4 multicast + 240.0.0.0/4 reserved
  return false;
}

function isPrivateIpV6(ip: string): boolean {
  const lower = ip.toLowerCase();
  if (lower === "::" || lower === "::1") return true;
  if (lower.startsWith("fe8") || lower.startsWith("fe9") || lower.startsWith("fea") || lower.startsWith("feb")) return true; // fe80::/10
  if (lower.startsWith("fc") || lower.startsWith("fd")) return true; // fc00::/7
  if (lower.startsWith("::ffff:")) {
    // IPv4-mapped — extract IPv4 portion
    const v4 = lower.slice(7);
    return isPrivateIpV4(v4);
  }
  return false;
}

export function isPrivateIp(ip: string): boolean {
  return ip.includes(":") ? isPrivateIpV6(ip) : isPrivateIpV4(ip);
}

export async function isUrlSafe(url: string): Promise<boolean> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (!["http:", "https:"].includes(parsed.protocol)) return false;

  try {
    const { address } = await lookup(parsed.hostname);
    return !isPrivateIp(address);
  } catch {
    return false;
  }
}

/**
 * Fetch a URL after validating its hostname does not resolve to a private/internal IP.
 * Disables redirects (set to "manual") to prevent SSRF via redirect to internal services.
 * Returns null if the URL is unsafe or the fetch fails.
 */
export async function safeFetch(url: string, init?: RequestInit): Promise<Response | null> {
  if (!(await isUrlSafe(url))) return null;
  try {
    return await fetch(url, { ...init, redirect: "manual" });
  } catch {
    return null;
  }
}
