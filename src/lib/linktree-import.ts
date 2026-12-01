import { SOCIAL_NETWORKS } from "@/lib/socials";

/** One item found on a Linktree page: a link, or a header (imported as a separator). */
export interface ImportedItem {
  type: "link" | "separator";
  title: string;
  url: string | null;
  /** Thumbnail shown in the button (hosted by Linktree). */
  iconUrl?: string | null;
  /** Short text shown above the button (e.g. a PDF's description). */
  description?: string | null;
  /** The link opens a PDF document. */
  isDocument?: boolean;
}

/** Linktree's image CDN: the only host we accept for imported thumbnails. */
export function isLinktreeImageUrl(u: unknown): u is string {
  return typeof u === "string" && u.length <= 2000 && /^https:\/\/ugc\.production\.linktr\.ee\/[^\s"'<>]+$/i.test(u);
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
    const modifiers = (l.modifiers ?? {}) as Raw;
    const thumb = [l.thumbnail, modifiers.thumbnailUrl].find(isLinktreeImageUrl) ?? null;
    const doc = documentOf(l);
    const url = doc?.url ?? l.url;
    if (isHttpUrl(url) && !/^https?:\/\/(www\.)?linktr\.ee\//i.test(url)) {
      items.push({
        type: "link",
        title: title || hostLabel(url),
        url,
        iconUrl: thumb,
        description: doc?.description || null,
        isDocument: !!doc,
      });
    } else if (title && type === "HEADER") {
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

/** Linktree "document" blocks (PDF): the file URL and description live in context.data (a JSON string). */
function documentOf(l: Raw): { url: string; description: string } | null {
  const ctx = (l.context ?? {}) as Raw;
  if (ctx.linkTypeId !== "document") return null;
  let d: Raw = {};
  try { d = typeof ctx.data === "string" ? JSON.parse(ctx.data) : ((ctx.data ?? {}) as Raw); } catch { /* ignore */ }
  const url = isHttpUrl(d.documentUrl) ? d.documentUrl : isHttpUrl(l.url) ? l.url : null;
  return url ? { url, description: str(d.description, 300) } : null;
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
