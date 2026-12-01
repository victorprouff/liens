import { lookup as dnsLookup } from "dns";
import { lookup } from "dns/promises";
import http from "http";
import https from "https";
import { isIP, type LookupFunction } from "net";
import { Readable } from "stream";

/**
 * Outgoing requests to URLs chosen by users (favicons, webhooks, calendars…)
 * must never reach the server itself or the internal network (SSRF).
 *
 * Checking the hostname once and then calling fetch() is not enough: fetch
 * resolves the name again, and a DNS record with a very short TTL can answer
 * a public address to the check and 127.0.0.1 to the request (DNS
 * rebinding). safeFetch() therefore connects through a DNS lookup that
 * refuses private addresses, so the address checked is the address used.
 */

function isPrivateIpV4(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((p) => Number.isNaN(p) || p < 0 || p > 255)) {
    return true;
  }
  const [a, b, c] = parts;
  if (a === 0) return true;                              // 0.0.0.0/8
  if (a === 10) return true;                             // 10.0.0.0/8 — RFC1918
  if (a === 100 && b >= 64 && b <= 127) return true;     // 100.64.0.0/10 — CGNAT
  if (a === 127) return true;                            // 127.0.0.0/8 — loopback
  if (a === 169 && b === 254) return true;               // 169.254.0.0/16 — link-local + cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;      // 172.16.0.0/12 — RFC1918
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true; // 192.0.0.0/24, 192.0.2.0/24 (TEST-NET-1)
  if (a === 192 && b === 88 && c === 99) return true;    // 192.88.99.0/24 — 6to4 relay
  if (a === 192 && b === 168) return true;               // 192.168.0.0/16 — RFC1918
  if (a === 198 && b >= 18 && b <= 19) return true;      // 198.18.0.0/15 — benchmark
  if (a === 198 && b === 51 && c === 100) return true;   // 198.51.100.0/24 — TEST-NET-2
  if (a === 203 && b === 0 && c === 113) return true;    // 203.0.113.0/24 — TEST-NET-3
  if (a >= 224) return true;                             // 224.0.0.0/4 multicast + 240.0.0.0/4 reserved
  return false;
}

/** Expands an IPv6 address to its 8 groups (numbers), or null if malformed. */
function ipv6Groups(ip: string): number[] | null {
  let addr = ip.toLowerCase().split("%")[0];
  // Trailing dotted IPv4 (::ffff:1.2.3.4) → two hex groups
  const v4 = addr.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (v4) {
    const p = v4[1].split(".").map(Number);
    if (p.some((n) => n > 255)) return null;
    addr = addr.slice(0, -v4[1].length) + `${((p[0] << 8) | p[1]).toString(16)}:${((p[2] << 8) | p[3]).toString(16)}`;
  }
  const halves = addr.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - head.length - tail.length;
  if (halves.length === 1 ? missing !== 0 : missing < 1) return null;
  const groups = [...head, ...Array(halves.length === 2 ? missing : 0).fill("0"), ...tail].map((g) => parseInt(g, 16));
  return groups.length === 8 && groups.every((g) => g >= 0 && g <= 0xffff) ? groups : null;
}

function isPrivateIpV6(ip: string): boolean {
  const g = ipv6Groups(ip);
  if (!g) return true;
  const embeddedV4 = (hi: number, lo: number) => `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;
  if (g.every((x) => x === 0)) return true;                                   // ::
  if (g.slice(0, 7).every((x) => x === 0) && g[7] === 1) return true;          // ::1
  if (g.slice(0, 5).every((x) => x === 0) && (g[5] === 0xffff || g[5] === 0)) {
    return isPrivateIpV4(embeddedV4(g[6], g[7]));                              // ::ffff:a.b.c.d, ::a.b.c.d
  }
  if (g[0] === 0x64 && g[1] === 0xff9b) return true;                           // 64:ff9b::/96 NAT64
  if (g[0] === 0x2002) return true;                                            // 2002::/16 6to4
  if (g[0] === 0x2001 && g[1] === 0) return true;                              // 2001::/32 Teredo
  if (g[0] === 0x2001 && g[1] === 0xdb8) return true;                          // 2001:db8::/32 documentation
  if ((g[0] & 0xffc0) === 0xfe80) return true;                                 // fe80::/10 link-local
  if ((g[0] & 0xfe00) === 0xfc00) return true;                                 // fc00::/7 unique local
  if ((g[0] & 0xff00) === 0xff00) return true;                                 // ff00::/8 multicast
  return false;
}

export function isPrivateIp(ip: string): boolean {
  return ip.includes(":") ? isPrivateIpV6(ip) : isPrivateIpV4(ip);
}

function isHttpUrl(url: string): URL | null {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Quick check before saving a URL (webhook, calendar…): http(s) and every
 * address of its hostname public. safeFetch() checks again when connecting.
 */
export async function isUrlSafe(url: string): Promise<boolean> {
  const parsed = isHttpUrl(url);
  if (!parsed) return false;
  const host = parsed.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host)) return !isPrivateIp(host);
  try {
    const addresses = await lookup(host, { all: true });
    return addresses.length > 0 && addresses.every((a) => !isPrivateIp(a.address));
  } catch {
    return false;
  }
}

class PrivateAddressError extends Error {
  code = "EPRIVATEADDRESS";
}

/** DNS lookup used for the connection itself: fails if any address is private. */
const publicOnlyLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, "", 4);
    const list = addresses as unknown as { address: string; family: number }[];
    if (list.length === 0 || list.some((a) => isPrivateIp(a.address))) {
      return callback(new PrivateAddressError(`${hostname} resolves to a private address`), "", 4);
    }
    if (options.all) return (callback as unknown as (e: null, a: typeof list) => void)(null, list);
    callback(null, list[0].address, list[0].family);
  });
};

function headersToObject(headers: HeadersInit | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  new Headers(headers).forEach((value, key) => {
    out[key] = value;
  });
  return out;
}

/**
 * Fetch a URL that a user provided, refusing private/internal addresses at
 * connection time. Redirects are never followed (the caller gets the 3xx and
 * decides). Returns null if the URL is unsafe or the request fails.
 *
 * Supports what the app needs: method, headers, string body, signal.
 */
export async function safeFetch(url: string, init: RequestInit = {}): Promise<Response | null> {
  const parsed = isHttpUrl(url);
  if (!parsed) return null;
  const literal = parsed.hostname.replace(/^\[|\]$/g, "");
  if (isIP(literal) && isPrivateIp(literal)) return null;

  const body = typeof init.body === "string" ? init.body : init.body == null ? undefined : null;
  if (body === null) throw new Error("safeFetch only supports string bodies");
  const client = parsed.protocol === "https:" ? https : http;

  return new Promise<Response | null>((resolve) => {
    const req = client.request(
      parsed,
      {
        method: init.method ?? "GET",
        headers: { ...headersToObject(init.headers), ...(body !== undefined ? { "content-length": String(Buffer.byteLength(body)) } : {}) },
        lookup: publicOnlyLookup,
        signal: init.signal ?? undefined,
      },
      (res) => {
        const headers = new Headers();
        for (const [key, value] of Object.entries(res.headers)) {
          if (Array.isArray(value)) value.forEach((v) => headers.append(key, v));
          else if (value !== undefined) headers.set(key, value);
        }
        const status = res.statusCode ?? 502;
        const noBody = init.method === "HEAD" || status === 204 || status === 304;
        if (noBody) res.resume();
        resolve(
          new Response(noBody ? null : (Readable.toWeb(res) as ReadableStream<Uint8Array>), {
            status: status < 200 || status > 599 ? 502 : status,
            statusText: res.statusMessage,
            headers,
          }),
        );
      },
    );
    req.on("error", () => resolve(null));
    if (body !== undefined) req.write(body);
    req.end();
  });
}
