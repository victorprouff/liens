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

/**
 * Reads the data Linktree embeds in its pages (Next.js __NEXT_DATA__), from the
 * page source pasted by the user. Linktree refuses requests from servers (406),
 * so the page is never downloaded by us. Pure function, runs in the browser.
 */
export function extractLinktree(source: string): LinktreePreview | null {
  const m = source.match(/<script[^>]*id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i);
  const json = m ? m[1] : source.trim().startsWith("{") ? source.trim() : null;
  if (!json) return null;
  let data: Raw;
  try { data = JSON.parse(json); } catch { return null; }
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

  const username = str(account.username, 64);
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
