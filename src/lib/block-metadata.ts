/**
 * Server-side cleaning of a block's settings (Link.metadata) before they are
 * stored, whatever the source: dashboard, public API / MCP or JSON import.
 *
 * Every type keeps only the keys it uses, with the right types, sizes and
 * safe URLs, so a hand-made request can't store what the editor can't (an
 * outside file in a media block, a `data:` link in the social icons…).
 * Premium options are reset when the owner isn't Premium.
 */

import { DAY_SHORT, parseClosures, parseHoursTimezone, type DayHours } from "@/lib/hours";
import { DEFAULT_ADDRESS, type AddressData } from "@/lib/address";
import { parseContactData } from "@/lib/contact";
import { parseContactFormData } from "@/lib/contact-form";
import { parseAnnouncementData } from "@/lib/announcement";
import { parseMenuData } from "@/lib/menu";
import { parseEventsData } from "@/lib/events";
import { TEXT_BLOCK_MAX } from "@/lib/text-block";
import { SOCIAL_NETWORKS } from "@/lib/socials";
import { parseMobileBehavior } from "@/lib/mobile-display";
import { parseSyncMarker } from "@/lib/sync/marker";
import { MAX_BLOCK_METADATA_CHARS } from "@/lib/url-schema";

/** Block types shown on the public page only for Premium accounts. */
export const PREMIUM_BLOCK_TYPES = new Set(["media", "announcement", "menu", "events", "form"]);

/** Blocks per page (dashboard, API and import). */
export const MAX_BLOCKS_PER_PAGE = 200;

export const LINK_DESCRIPTION_MAX = 300;
const ADDRESS_FIELD_MAX = 200;
const SOCIAL_URL_MAX = 2048;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export class BlockMetadataError extends Error {}

export interface CleanContext {
  /** Id of the block (a media block may only point to its own file). */
  linkId?: string;
  /** Premium owner: otherwise Premium options are reset. */
  premium: boolean;
  /** Settings stored before this change (kept for Premium options a free account can't change). */
  stored?: unknown;
}

type Meta = Record<string, unknown>;

function asObject(v: unknown): Meta {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Meta) : {};
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Profile address typed by the owner → https URL, or null when unusable. */
export function cleanSocialUrl(value: unknown): string | null {
  const s = str(value, SOCIAL_URL_MAX);
  if (!s) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`;
  try {
    const u = new URL(withScheme);
    if ((u.protocol !== "https:" && u.protocol !== "http:") || !u.hostname.includes(".")) return null;
    return u.toString();
  } catch {
    return null;
  }
}

function cleanHours(raw: unknown): DayHours[] | undefined {
  if (!Array.isArray(raw) || raw.length !== 7) return undefined;
  return raw.map((d, i) => {
    const day = asObject(d);
    // Older blocks stored one open/close pair per day instead of slots[].
    const rawSlots = Array.isArray(day.slots) ? day.slots : [{ open: day.open, close: day.close }];
    const slots = rawSlots
      .map((s) => asObject(s))
      .filter((s) => typeof s.open === "string" && TIME_RE.test(s.open) && typeof s.close === "string" && TIME_RE.test(s.close))
      .slice(0, 4)
      .map((s) => ({ open: s.open as string, close: s.close as string }));
    return {
      day: DAY_SHORT[i],
      closed: day.closed === true || slots.length === 0,
      slots: slots.length ? slots : [{ open: "09:00", close: "18:00" }],
    };
  });
}

/** Keeps the sync status already stored on the block (written by the sync only). */
function withSync(out: Meta, metadata: Meta): Meta {
  return parseSyncMarker(metadata) ? { ...out, sync: metadata.sync } : out;
}

/** Only a file stored by our upload route for this very block. */
function cleanMediaFile(metadata: Meta, linkId: string | undefined): Meta {
  const fileUrl = metadata.fileUrl;
  if (fileUrl === null || fileUrl === undefined || fileUrl === "") return { fileUrl: null, fileType: null };
  const m = typeof fileUrl === "string" ? /^\/api\/file\/media\/([A-Za-z0-9_-]+)\.(webp|pdf|jpg|png|gif)(\?t=\d+)?$/.exec(fileUrl) : null;
  if (!m || !linkId || m[1] !== linkId) {
    throw new BlockMetadataError("The file of a media block must be sent through the upload form");
  }
  return { fileUrl, fileType: m[2] === "pdf" ? "pdf" : "image" };
}

/**
 * Settings of a block of this type, cleaned. Throws BlockMetadataError when
 * they can't be stored (wrong media file, too large).
 */
export function cleanBlockMetadata(type: string, metadata: unknown, ctx: CleanContext): Meta {
  const m = asObject(metadata);
  let out: Meta;
  switch (type) {
    case "link": {
      out = {};
      const description = str(m.description, LINK_DESCRIPTION_MAX);
      if (description) out.description = description;
      if (m.featured === true) out.featured = true;
      if (m.previewMode === "none" || m.previewMode === "thumbnail" || m.previewMode === "full") out.previewMode = m.previewMode;
      break;
    }
    case "separator": {
      out = {};
      if (m.columns === 2 || m.columns === 3) out.columns = m.columns;
      break;
    }
    case "text":
      out = { content: str(m.content, TEXT_BLOCK_MAX) };
      break;
    case "hours": {
      const stored = asObject(ctx.stored);
      out = {
        hours: cleanHours(m.hours) ?? cleanHours(stored.hours) ?? undefined,
        timezone: parseHoursTimezone(m),
        // Exceptional closures are Premium: a free account keeps what was stored.
        closures: ctx.premium ? parseClosures(m) : parseClosures(stored),
      };
      if (!out.hours) delete out.hours;
      out = withSync(out, m);
      break;
    }
    case "address": {
      const a = asObject(m.address);
      const address = Object.fromEntries(
        (Object.keys(DEFAULT_ADDRESS) as (keyof AddressData)[]).map((k) => [k, typeof a[k] === "string" ? str(a[k], ADDRESS_FIELD_MAX) : DEFAULT_ADDRESS[k]]),
      );
      out = { address };
      break;
    }
    case "socials": {
      const s = asObject(m.socials);
      const socials: Record<string, string> = {};
      for (const n of SOCIAL_NETWORKS) {
        const url = cleanSocialUrl(s[n.id]);
        if (url) socials[n.id] = url;
      }
      out = { socials };
      if (m.monochrome === true) out.monochrome = true;
      break;
    }
    case "contact":
      out = { contact: parseContactData(m), quickActions: m.quickActions === true };
      break;
    case "announcement":
      out = { ...parseAnnouncementData(m) };
      break;
    case "menu":
      out = { ...parseMenuData(m) };
      break;
    case "events":
      out = withSync({ ...parseEventsData(m) }, m);
      break;
    case "form":
      out = { ...parseContactFormData(m) };
      break;
    case "booking":
      // The inline agenda is Premium.
      out = { display: ctx.premium && m.display === "embed" ? "embed" : "button", mobile: parseMobileBehavior(m) };
      break;
    case "media":
      out = cleanMediaFile(m, ctx.linkId);
      break;
    case "payment":
    case "review":
      out = {};
      break;
    default:
      throw new BlockMetadataError("Unknown block type");
  }
  if (JSON.stringify(out).length > MAX_BLOCK_METADATA_CHARS) throw new BlockMetadataError("Block settings too large");
  return out;
}
