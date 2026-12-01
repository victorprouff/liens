import { safeFetch } from "@/lib/safe-fetch";
import { SOCIAL_NETWORKS } from "@/lib/socials";

/** One item found on a Linktree page: a link, or a header (imported as a separator). */
export interface ImportedItem {
  type: "link" | "separator";
  title: string;
  url: string | null;
}

export interface LinktreePreview {
  username: string;
  displayName: string | null;
  bio: string | null;
  items: ImportedItem[];
  /** Social icons, keyed by our network ids (instagram, tiktok…). */
  socials: Record<string, string>;
}

export const IMPORT_MAX_ITEMS = 100;
const MAX_HTML = 3 * 1024 * 1024;

/** "linktr.ee/name", "https://linktr.ee/name", "@name" or "name" → "name". */
export function parseLinktreeUsername(input: string): string | null {
  let s = input.trim();
  const m = s.match(/^(?:https?:\/\/)?(?:www\.)?linktr\.ee\/([^/?#]+)/i);
  s = m ? m[1] : s.replace(/^@/, "");
  try { s = decodeURIComponent(s); } catch { return null; }
  return /^[A-Za-z0-9._-]{1,64}$/.test(s) ? s : null;
}

const SOCIAL_HOSTS: Record<string, string[]> = {
  youtube: ["youtube.com", "youtu.be"],
  instagram: ["instagram.com"],
  tiktok: ["tiktok.com"],
  facebook: ["facebook.com", "fb.com"],
  x: ["x.com", "twitter.com"],
  snapchat: ["snapchat.com"],
  bluesky: ["bsky.app"],
  linkedin: ["linkedin.com"],
  github: ["github.com"],
  discord: ["discord.gg", "discord.com"],
  twitch: ["twitch.tv"],
  threads: ["threads.net", "threads.com"],
  pinterest: ["pinterest.com", "pinterest.fr", "pin.it"],
  whatsapp: ["wa.me", "whatsapp.com"],
  telegram: ["t.me", "telegram.me"],
};

/** Our social network id for a profile URL, if we know the site. */
export function socialIdFromUrl(url: string): string | null {
  let host: string;
  try { host = new URL(url).hostname.toLowerCase().replace(/^(www|m)\./, ""); } catch { return null; }
  for (const [id, hosts] of Object.entries(SOCIAL_HOSTS)) {
    if (hosts.some((h) => host === h || host.endsWith(`.${h}`))) return id;
  }
  return null;
}

const isHttpUrl = (u: unknown): u is string => typeof u === "string" && /^https?:\/\/[^\s]+$/i.test(u) && u.length <= 2000;
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

type Raw = Record<string, unknown>;

/** Reads the data Linktree embeds in its pages (Next.js __NEXT_DATA__). */
export function extractLinktree(html: string, username: string): LinktreePreview | null {
  const m = html.match(/<script[^>]*id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i);
  if (!m) return null;
  let data: Raw;
  try { data = JSON.parse(m[1]); } catch { return null; }
  const pageProps = ((data.props as Raw | undefined)?.pageProps ?? {}) as Raw;
  const account = (pageProps.account ?? {}) as Raw;

  let rawLinks = (Array.isArray(pageProps.links) ? pageProps.links : Array.isArray(account.links) ? account.links : null) as Raw[] | null;
  if (!rawLinks) rawLinks = findLinkLikeObjects(pageProps);
  const sorted = [...rawLinks].sort((a, b) => (Number(a.position) || 0) - (Number(b.position) || 0));

  const items: ImportedItem[] = [];
  for (const l of sorted) {
    if (!l || typeof l !== "object" || l.locked === true) continue;
    const title = str(l.title, 100);
    const type = String(l.type ?? "").toUpperCase();
    if (isHttpUrl(l.url) && !/^https?:\/\/(www\.)?linktr\.ee\//i.test(l.url)) {
      items.push({ type: "link", title: title || hostLabel(l.url), url: l.url });
    } else if (title && (type === "HEADER" || !l.url)) {
      items.push({ type: "separator", title, url: null });
    }
    if (items.length >= IMPORT_MAX_ITEMS) break;
  }

  const socials: Record<string, string> = {};
  const rawSocials = (Array.isArray(pageProps.socialLinks) ? pageProps.socialLinks : Array.isArray(account.socialLinks) ? account.socialLinks : []) as Raw[];
  for (const s of rawSocials) {
    if (!s || !isHttpUrl(s.url)) continue;
    const typed = String(s.type ?? "").toLowerCase();
    const id = SOCIAL_NETWORKS.some((n) => n.id === typed) ? typed : socialIdFromUrl(s.url);
    if (id && !socials[id]) socials[id] = s.url;
  }

  const displayName = str(account.pageTitle, 60) || null;
  const bio = str(account.description, 500) || null;
  if (items.length === 0 && Object.keys(socials).length === 0 && !displayName) return null;
  return { username, displayName, bio, items, socials };
}

/** Fallback when the page layout changes: any {title, url} objects in the page data. */
function findLinkLikeObjects(root: unknown): Raw[] {
  const out: Raw[] = [];
  const seen = new Set<string>();
  const walk = (v: unknown, depth: number) => {
    if (depth > 8 || out.length >= IMPORT_MAX_ITEMS || !v || typeof v !== "object") return;
    if (Array.isArray(v)) { v.forEach((x) => walk(x, depth + 1)); return; }
    const o = v as Raw;
    if (typeof o.title === "string" && isHttpUrl(o.url) && !seen.has(o.url)) {
      seen.add(o.url);
      out.push(o);
      return;
    }
    Object.values(o).forEach((x) => walk(x, depth + 1));
  };
  walk(root, 0);
  return out;
}

function hostLabel(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url.slice(0, 100); }
}

export type FetchLinktreeResult = { ok: true; preview: LinktreePreview } | { ok: false; error: "notFound" | "unreachable" | "unreadable" };

// Linktree sits behind Cloudflare, which rejects (403) requests whose
// User-Agent looks like a bot. Send the headers of a regular browser.
const BROWSER_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.8",
};

/** Downloads a public Linktree page. Only linktr.ee is ever requested. */
export async function fetchLinktree(username: string): Promise<FetchLinktreeResult> {
  let url = `https://linktr.ee/${encodeURIComponent(username)}`;
  let res: Response | null = null;
  for (let hop = 0; hop < 3; hop++) {
    res = await safeFetch(url, {
      headers: BROWSER_HEADERS,
      signal: AbortSignal.timeout(8000),
    });
    if (!res) {
      console.warn(`[linktree-import] ${url}: network error or timeout`);
      return { ok: false, error: "unreachable" };
    }
    if (res.status < 300 || res.status >= 400) break;
    const next = res.headers.get("location");
    if (!next) break;
    const target = new URL(next, url);
    // Follow redirects within linktr.ee only (e.g. case changes in the username).
    if (target.protocol !== "https:" || !/^(www\.)?linktr\.ee$/i.test(target.hostname)) return { ok: false, error: "notFound" };
    url = target.toString();
  }
  if (!res || res.status === 404) return { ok: false, error: "notFound" };
  if (!res.ok) {
    console.warn(`[linktree-import] ${url}: HTTP ${res.status}`);
    return { ok: false, error: "unreachable" };
  }
  const html = await res.text().catch(() => "");
  if (!html || html.length > MAX_HTML) return { ok: false, error: "unreadable" };
  const preview = extractLinktree(html, username);
  return preview ? { ok: true, preview } : { ok: false, error: "unreadable" };
}
