import { cache } from "react";
import { randomBytes } from "node:crypto";
import { Resolver } from "node:dns/promises";
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { db } from "@/lib/db";
import { getAppUrl } from "@/lib/app-url";
import { getProfileUrl } from "@/lib/utils";

/**
 * Custom domains (Premium, SaaS only).
 *
 * Flow: the user enters a hostname → we show the DNS records to create
 * (CNAME/A towards liens.app + a TXT proving ownership) → "Verify" checks
 * the DNS, writes a Traefik route for the hostname (Traefik then requests a
 * Let's Encrypt certificate on its own) → once the page answers over HTTPS
 * the domain becomes active and liens.app/username redirects to it.
 *
 * Server configuration (all optional except the first two for automatic TLS):
 *   CUSTOM_DOMAINS_TRAEFIK_DIR     folder watched by Traefik's file provider,
 *                                  mounted in the app container
 *   CUSTOM_DOMAINS_UPSTREAM        URL Traefik uses to reach the app,
 *                                  e.g. http://liens-app-abc123:3000
 *   CUSTOM_DOMAINS_CERT_RESOLVER   Traefik certificate resolver (letsencrypt)
 *   CUSTOM_DOMAINS_ENTRYPOINTS     "web,websecure" (HTTP, HTTPS entry points)
 *   CUSTOM_DOMAINS_TARGET          hostname users point their CNAME to
 *                                  (defaults to the app hostname)
 * Without CUSTOM_DOMAINS_TRAEFIK_DIR no route is written: the domain still
 * activates as soon as it answers over HTTPS (manual or CDN-managed TLS).
 */

export type DomainStatus = "pending" | "provisioning" | "active";

/** TXT record name prefix: _liens.menu.monresto.fr */
export const TXT_PREFIX = "_liens";

export function isCustomDomainsEnabled(): boolean {
  return process.env.MULTI_TENANT === "true";
}

function appHostname(): string {
  return new URL(getAppUrl()).hostname;
}

/** Hostname users point their CNAME to. */
export function cnameTarget(): string {
  return (process.env.CUSTOM_DOMAINS_TARGET || appHostname()).trim().toLowerCase();
}

const LABEL_RE = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;

export type NormalizeResult = { ok: true; hostname: string } | { ok: false; error: "invalid" | "reserved" };

/**
 * Turns what the user typed ("https://Menu.MonResto.fr/", "www.café.fr")
 * into a bare ASCII hostname, or explains why it can't be used.
 */
export function normalizeHostname(input: string): NormalizeResult {
  let raw = input.trim().toLowerCase();
  if (!raw) return { ok: false, error: "invalid" };
  if (!/^[a-z][a-z0-9+.-]*:\/\//.test(raw)) raw = `http://${raw}`;
  let hostname: string;
  try {
    hostname = new URL(raw).hostname; // also converts IDN to punycode
  } catch {
    return { ok: false, error: "invalid" };
  }
  hostname = hostname.replace(/\.$/, "");
  const labels = hostname.split(".");
  if (
    hostname.length > 253 ||
    labels.length < 2 ||
    !labels.every((l) => LABEL_RE.test(l)) ||
    !/^(xn--[a-z0-9-]+|[a-z]{2,63})$/.test(labels[labels.length - 1]) // no IPs, real TLD
  ) {
    return { ok: false, error: "invalid" };
  }
  const own = [appHostname(), cnameTarget()];
  if (own.some((h) => hostname === h || hostname.endsWith(`.${h}`))) {
    return { ok: false, error: "reserved" };
  }
  return { ok: true, hostname };
}

/** True for a domain at the root of its zone (needs an A record, not a CNAME). Heuristic. */
export function isApexDomain(hostname: string): boolean {
  const labels = hostname.split(".");
  if (labels.length === 2) return true;
  // co.uk, com.au… : three labels with a short second-level label
  return labels.length === 3 && /^(co|com|net|org|gov|ac|edu)$/.test(labels[1]);
}

export function newVerifyToken(): string {
  return `liens-verify=${randomBytes(12).toString("base64url")}`;
}

// ── DNS ─────────────────────────────────────────────────────────────────────

// Public resolvers: fresh answers right after the user edits their DNS, and
// no surprise from the container's own resolver (VPN DNS, split horizon…).
const resolver = new Resolver({ timeout: 4000, tries: 2 });
resolver.setServers(["1.1.1.1", "8.8.8.8", "9.9.9.9"]);

const systemResolver = new Resolver({ timeout: 4000, tries: 2 });
const NO_RECORD = new Set(["ENODATA", "ENOTFOUND", "NXDOMAIN"]);

/** Records of a name, [] when there are none. Falls back to the system resolver if public DNS is unreachable. */
async function lookup<T>(query: (r: Resolver) => Promise<T[]>): Promise<T[]> {
  try {
    return await query(resolver);
  } catch (err) {
    if (NO_RECORD.has((err as { code?: string }).code ?? "")) return [];
    try {
      return await query(systemResolver);
    } catch {
      return [];
    }
  }
}

/** IPv4 and IPv6 addresses of liens.app, to show in the instructions and compare against. */
export async function serverAddresses(): Promise<{ v4: string[]; v6: string[] }> {
  const target = cnameTarget();
  const [v4, v6] = await Promise.all([lookup((r) => r.resolve4(target)), lookup((r) => r.resolve6(target))]);
  return { v4, v6 };
}

export type DnsCheck = {
  txtOk: boolean;
  /** "ok", "missing" (no A/CNAME), "elsewhere" (points to another server), "ipv6" (stray AAAA record) */
  routing: "ok" | "missing" | "elsewhere" | "ipv6";
  foundAddresses: string[];
};

export async function checkDns(hostname: string, token: string): Promise<DnsCheck> {
  const [txt, v4, v6, server] = await Promise.all([
    lookup((r) => r.resolveTxt(`${TXT_PREFIX}.${hostname}`)),
    lookup((r) => r.resolve4(hostname)),
    lookup((r) => r.resolve6(hostname)),
    serverAddresses(),
  ]);
  const txtOk = txt.some((chunks) => chunks.join("").trim() === token);

  let routing: DnsCheck["routing"] = "ok";
  if (v4.length === 0 && v6.length === 0) routing = "missing";
  else if (v4.length === 0 || !v4.every((ip) => server.v4.includes(ip))) routing = "elsewhere";
  // Let's Encrypt prefers IPv6: an AAAA record to another server breaks the certificate.
  else if (v6.length > 0 && !v6.every((ip) => server.v6.includes(ip))) routing = "ipv6";

  return { txtOk, routing, foundAddresses: [...v4, ...v6] };
}

// ── HTTPS ───────────────────────────────────────────────────────────────────

/** Whether the domain already reaches this app over HTTPS with a valid certificate. */
export async function checkHttps(hostname: string): Promise<boolean> {
  try {
    const res = await fetch(`https://${hostname}/api/domain-check`, {
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return false;
    const body = (await res.json()) as { service?: string; host?: string };
    return body.service === "liens.app" && body.host === hostname;
  } catch {
    return false; // TLS error (no certificate yet), timeout, wrong server…
  }
}

// ── Traefik routes ─────────────────────────────────────────────────────────

function traefikDir(): string | null {
  return process.env.CUSTOM_DOMAINS_TRAEFIK_DIR?.trim() || null;
}

function routeName(hostname: string): string {
  return `liens-domain-${hostname.replace(/\./g, "-")}`;
}

function routeFile(dir: string, hostname: string): string {
  return path.join(dir, `${routeName(hostname)}.yml`);
}

/** Traefik dynamic configuration serving one custom domain, with its own certificate. */
export function buildTraefikConfig(hostname: string, username: string, upstream: string): string {
  const name = routeName(hostname);
  const resolverName = process.env.CUSTOM_DOMAINS_CERT_RESOLVER?.trim() || "letsencrypt";
  const [web, websecure] = (process.env.CUSTOM_DOMAINS_ENTRYPOINTS || "web,websecure").split(",").map((s) => s.trim());
  // hostname is validated by normalizeHostname (a-z, 0-9, dots, hyphens): safe inside the rule.
  return `# Généré par liens.app pour @${username}. Ne pas modifier : le fichier est réécrit ou supprimé par l'application.
http:
  routers:
    ${name}:
      rule: "Host(\`${hostname}\`)"
      entryPoints:
        - ${websecure}
      service: ${name}
      tls:
        certResolver: ${resolverName}
    ${name}-http:
      rule: "Host(\`${hostname}\`)"
      entryPoints:
        - ${web}
      middlewares:
        - ${name}-https
      service: ${name}
  middlewares:
    ${name}-https:
      redirectScheme:
        scheme: https
        permanent: true
  services:
    ${name}:
      loadBalancer:
        servers:
          - url: "${upstream}"
`;
}

/** Writes the Traefik route of a domain. Returns false when routes are not managed by the app. */
export async function writeTraefikRoute(hostname: string, username: string): Promise<boolean> {
  const dir = traefikDir();
  const upstream = process.env.CUSTOM_DOMAINS_UPSTREAM?.trim();
  if (!dir || !upstream) return false;
  await mkdir(dir, { recursive: true });
  const file = routeFile(dir, hostname);
  // Write then rename, so Traefik never loads a half-written file.
  const tmp = `${file}.tmp`;
  await writeFile(tmp, buildTraefikConfig(hostname, username, upstream), "utf8");
  await rename(tmp, file);
  return true;
}

export async function removeTraefikRoute(hostname: string): Promise<void> {
  const dir = traefikDir();
  if (!dir) return;
  await rm(routeFile(dir, hostname), { force: true }).catch(() => {});
}

/** Removes the route of a user's domain (account deletion). */
export async function removeUserDomainRoute(userId: string): Promise<void> {
  const domain = await db.customDomain.findUnique({ where: { userId }, select: { hostname: true, status: true } });
  if (domain && domain.status !== "pending") await removeTraefikRoute(domain.hostname);
}

// ── Lookups ─────────────────────────────────────────────────────────────────

/** The active custom domain of a user, if they can use it (Premium). */
export const getActiveDomain = cache(async (userId: string): Promise<string | null> => {
  if (!isCustomDomainsEnabled()) return null;
  const domain = await db.customDomain.findUnique({
    where: { userId },
    select: { hostname: true, status: true, user: { select: { isPremium: true } } },
  });
  return domain?.status === "active" && domain.user.isPremium ? domain.hostname : null;
});

/** Public address of a page: its custom domain when active, else username.liens.app. */
export async function getPublicProfileUrl(user: { id: string; username: string }): Promise<string> {
  const domain = await getActiveDomain(user.id);
  return domain ? `https://${domain}` : getProfileUrl(user.username);
}

/** User served by a custom domain (verified domain, active account, Premium). */
export const findUserByDomain = cache(async (hostname: string) => {
  const domain = await db.customDomain.findFirst({
    where: { hostname, status: { in: ["provisioning", "active"] } },
    select: { status: true, user: { select: { id: true, username: true, isActive: true, isPremium: true } } },
  });
  if (!domain || !domain.user.isActive) return null;
  return { ...domain.user, domainStatus: domain.status as DomainStatus };
});
