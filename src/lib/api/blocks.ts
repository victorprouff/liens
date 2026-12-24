import { parseSyncMarker, SYNCED_FIELDS, withoutSync } from "@/lib/sync/marker";
import { z } from "zod";
import { linkUrlSchema } from "@/lib/url-schema";
import type { Link } from "@prisma/client";
import { db } from "@/lib/db";
import { revalidateProfile, revalidateProfileOf } from "@/lib/public-profile";
import { getPublicProfileUrl } from "@/lib/custom-domain";
import { DAY_SHORT, DEFAULT_HOURS, parseClosures, parseHoursData, parseHoursTimezone } from "@/lib/hours";
import { DEFAULT_ADDRESS } from "@/lib/address";
import { DEFAULT_CONTACT } from "@/lib/contact";
import { DEFAULT_MENU, parseMenuData } from "@/lib/menu";
import { DEFAULT_CONTACT_FORM } from "@/lib/contact-form";
import { EVENTS_LIMITS, parseEventsData } from "@/lib/events";
import { TEXT_BLOCK_MAX } from "@/lib/text-block";
import { pruneMenuPhotos, removeMenuPhotos } from "@/lib/menu-photos";
import { hasScope, scopeForBlockType, type ApiScope } from "@/lib/api/scopes";
import { MOBILE_BEHAVIORS } from "@/lib/mobile-display";
import { notifyPageChange, type PageChange } from "@/lib/api/webhooks";
import { featuredLinksWhere, isFeaturedLink, MAX_FEATURED_LINKS } from "@/lib/featured-link";
import { BlockMetadataError, cleanBlockMetadata, MAX_BLOCKS_PER_PAGE } from "@/lib/block-metadata";
import { legalNoticeSchema, parseLegalNotice, toStoredLegalNotice, legalNoticeUrl, hasLegalNotice } from "@/lib/legal-notice";

/**
 * Page content operations shared by the public REST API (/api/v1) and the
 * MCP server (/api/mcp). Callers are already authenticated and Premium.
 * Every write refreshes the public page cache and notifies the webhooks.
 */

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export interface ApiActor {
  userId: string;
  keyName: string;
  /** Write rights of the key (see lib/api/scopes.ts). */
  scopes: string[];
}

export const BLOCK_TYPES = [
  "link", "separator", "text", "hours", "address", "socials", "contact", "announcement",
  "form", "events", "menu", "payment", "review", "booking", "media",
] as const;
export type BlockType = (typeof BLOCK_TYPES)[number];

/** Types that open an address (`url`). */
const URL_TYPES = new Set(["link", "booking", "review", "payment"]);

/** Types whose title may be empty. */
const OPTIONAL_TITLE_TYPES = new Set(["separator", "text", "socials", "address", "hours", "contact"]);

/** Metadata of a freshly created block (same defaults as the dashboard). */
export function defaultBlockMetadata(type: string): object | undefined {
  switch (type) {
    case "hours": return { hours: DEFAULT_HOURS };
    case "text": return { content: "" };
    case "address": return { address: DEFAULT_ADDRESS };
    case "socials": return { socials: {} };
    case "contact": return { contact: DEFAULT_CONTACT, quickActions: true };
    case "announcement": return { message: "", tone: "theme" };
    case "menu": return { ...DEFAULT_MENU };
    case "events": return { events: [] };
    case "form": return { ...DEFAULT_CONTACT_FORM };
    case "booking": return { display: "button", mobile: "same" };
    case "media": return { fileUrl: null, fileType: null };
    default: return undefined;
  }
}

// ─── Validation of the structured blocks ─────────────────────────────────────

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must be HH:MM (24 h)");
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD");

const dayHoursSchema = z.object({
  closed: z.boolean().default(false),
  slots: z.array(z.object({ open: time, close: time })).max(4).default([]),
});

export const closureSchema = z.object({
  from: date,
  to: date,
  label: z.string().max(80).default(""),
}).refine((c) => c.from <= c.to, { message: "`to` must be on or after `from`", path: ["to"] });

const hoursDataSchema = z.object({
  hours: z.array(dayHoursSchema).length(7, "hours must list the 7 days, Monday first").optional(),
  timezone: z.string().refine((tz) => {
    try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return true; } catch { return false; }
  }, "Unknown time zone (use an IANA name such as Europe/Paris)").optional(),
  closures: z.array(closureSchema).max(10).optional(),
});

export const eventSchema = z.object({
  date,
  time: z.union([time, z.literal("")]).default(""),
  title: z.string().trim().min(1).max(EVENTS_LIMITS.title),
  place: z.string().max(EVENTS_LIMITS.place).default(""),
  url: z.union([linkUrlSchema, z.literal("")]).default(""),
  soldOut: z.boolean().default(false),
});

const eventsDataSchema = z.object({ events: z.array(eventSchema).max(EVENTS_LIMITS.events) });

const menuDataSchema = z.object({
  note: z.string().max(300).optional(),
  sections: z.array(z.object({
    title: z.string().max(80).default(""),
    items: z.array(z.object({
      name: z.string().min(1).max(100),
      description: z.string().max(300).default(""),
      price: z.string().max(30).default(""),
      tags: z.array(z.string()).default([]),
      photo: z.string().default(""),
    })).max(60).default([]),
  })).max(20).optional(),
});

const bookingDataSchema = z.object({
  display: z.enum(["button", "embed"]).optional(),
  mobile: z.enum(MOBILE_BEHAVIORS).optional(),
});

function issue(err: z.ZodError): string {
  const i = err.issues[0];
  return i ? `${i.path.join(".") || "data"}: ${i.message}` : "Invalid data";
}

/** New metadata of a block: `data` is merged into the current one, then validated. */
function mergeBlockData(type: string, current: unknown, data: Record<string, unknown>): object {
  // The sync status is written by the sync only (lib/sync/run.ts), never through the API.
  data = withoutSync(data);
  const base = (current && typeof current === "object" ? current : {}) as Record<string, unknown>;
  if (type === "hours") {
    const parsed = hoursDataSchema.safeParse(data);
    if (!parsed.success) throw new ApiError(422, issue(parsed.error));
    const hours = parsed.data.hours
      ? parsed.data.hours.map((d, i) => ({ day: DAY_SHORT[i], closed: d.closed || d.slots.length === 0, slots: d.slots.length ? d.slots : [{ open: "09:00", close: "18:00" }] }))
      : parseHoursData(base);
    return {
      ...base,
      hours,
      timezone: parsed.data.timezone ?? parseHoursTimezone(base),
      closures: parsed.data.closures ?? parseClosures(base),
    };
  }
  if (type === "events") {
    const parsed = eventsDataSchema.safeParse(data);
    if (!parsed.success) throw new ApiError(422, issue(parsed.error));
    return { ...base, ...parseEventsData(parsed.data) };
  }
  if (type === "menu") {
    const parsed = menuDataSchema.safeParse(data);
    if (!parsed.success) throw new ApiError(422, issue(parsed.error));
    return parseMenuData({ ...base, ...parsed.data });
  }
  if (type === "booking") {
    const parsed = bookingDataSchema.safeParse(data);
    if (!parsed.success) throw new ApiError(422, issue(parsed.error));
    data = { ...data, ...parsed.data };
  }
  if ("featured" in data && typeof data.featured !== "boolean") throw new ApiError(422, "data.featured must be true or false");
  if ("quickActions" in data && typeof data.quickActions !== "boolean") throw new ApiError(422, "data.quickActions must be true or false");
  if (type === "text") {
    const content = data.content;
    if (content !== undefined && typeof content !== "string") throw new ApiError(422, "data.content must be a string");
    if (typeof content === "string" && content.length > TEXT_BLOCK_MAX) throw new ApiError(422, `data.content is limited to ${TEXT_BLOCK_MAX} characters`);
  }
  const merged = { ...base, ...data };
  if (JSON.stringify(merged).length > 50_000) throw new ApiError(422, "data is too large");
  return merged;
}

/** Merged then cleaned like a dashboard change (only the keys of the type, safe URLs, sizes). */
function nextBlockData(type: string, current: unknown, data: Record<string, unknown>, linkId?: string): object {
  const merged = mergeBlockData(type, current, data);
  try {
    // Callers are Premium (checked in lib/api/http.ts).
    return cleanBlockMetadata(type, merged, { linkId, premium: true, stored: current });
  } catch (e) {
    if (e instanceof BlockMetadataError) throw new ApiError(422, `data: ${e.message}`);
    throw e;
  }
}

// ─── Serialisation ───────────────────────────────────────────────────────────

/** A block as returned by the API: structured blocks get their data cleaned up. */
export function serializeBlock(link: Link) {
  let data: unknown = link.metadata ?? {};
  if (link.type === "hours") {
    data = { hours: parseHoursData(link.metadata), timezone: parseHoursTimezone(link.metadata), closures: parseClosures(link.metadata) };
  } else if (link.type === "events") {
    data = parseEventsData(link.metadata);
  } else if (link.type === "menu") {
    data = parseMenuData(link.metadata);
  }
  return {
    id: link.id,
    type: link.type,
    title: link.title,
    url: link.url,
    enabled: link.enabled,
    position: link.position,
    startsAt: link.startsAt?.toISOString() ?? null,
    endsAt: link.endsAt?.toISOString() ?? null,
    updatedAt: link.updatedAt.toISOString(),
    data,
  };
}

async function changed(actor: ApiActor, change: Omit<PageChange, "source">) {
  await revalidateProfileOf(actor.userId);
  notifyPageChange(actor.userId, { ...change, source: { type: "api", keyName: actor.keyName } });
}

const SCOPE_LABELS: Record<ApiScope, string> = {
  profile: "profile", hours: "opening hours", events: "events", menu: "menu", links: "links", blocks: "other blocks",
};

/** Throws 403 when the key may not change this part of the page. */
export function requireScope(actor: ApiActor, scope: ApiScope): void {
  if (!hasScope(actor.scopes, scope)) {
    throw new ApiError(403, `This API key is not allowed to change ${SCOPE_LABELS[scope]} (read-only for this part). Create a key with this right in the settings.`);
  }
}

async function ownBlock(actor: ApiActor, id: string): Promise<Link> {
  const link = await db.link.findUnique({ where: { id } });
  if (!link || link.userId !== actor.userId) throw new ApiError(404, "Block not found");
  return link;
}

// ─── Profile ─────────────────────────────────────────────────────────────────

export const profileUpdateSchema = z.object({
  displayName: z.string().max(60).optional(),
  tagline: z.string().max(100).optional(),
  bio: z.string().max(Number(process.env.BIO_MAX_LENGTH ?? 600)).optional(),
  // Merged into the current notice; every field empty removes it.
  legalNotice: legalNoticeSchema.optional(),
}).strict();

const PROFILE_SELECT = { id: true, username: true, displayName: true, tagline: true, bio: true, isPremium: true, legalNotice: true } as const;

async function serializeProfile(user: { id: string; username: string; displayName: string | null; tagline: string | null; bio: string | null; legalNotice: unknown }) {
  const url = await getPublicProfileUrl({ id: user.id, username: user.username });
  return {
    username: user.username,
    url,
    displayName: user.displayName,
    tagline: user.tagline,
    bio: user.bio,
    legalNotice: parseLegalNotice(user.legalNotice),
    legalNoticeUrl: hasLegalNotice(user.legalNotice) ? legalNoticeUrl(url) : null,
  };
}

export async function getProfile(actor: ApiActor) {
  const user = await db.user.findUnique({ where: { id: actor.userId }, select: PROFILE_SELECT });
  if (!user) throw new ApiError(404, "Account not found");
  return serializeProfile(user);
}

export async function updateProfile(actor: ApiActor, input: unknown) {
  requireScope(actor, "profile");
  const parsed = profileUpdateSchema.safeParse(input);
  if (!parsed.success) throw new ApiError(422, issue(parsed.error));
  const { legalNotice, ...fields } = parsed.data;
  let notice: object | undefined;
  if (legalNotice) {
    const current = await db.user.findUnique({ where: { id: actor.userId }, select: { legalNotice: true } });
    notice = toStoredLegalNotice({ ...parseLegalNotice(current?.legalNotice), ...legalNotice }) ?? {};
  }
  const user = await db.user.update({ where: { id: actor.userId }, data: { ...fields, ...(notice ? { legalNotice: notice } : {}) }, select: PROFILE_SELECT });
  revalidateProfile(user.username);
  notifyPageChange(actor.userId, { action: "profile.updated", source: { type: "api", keyName: actor.keyName } });
  return serializeProfile(user);
}

// ─── Blocks ──────────────────────────────────────────────────────────────────

export async function listBlocks(actor: ApiActor, type?: string | null) {
  const links = await db.link.findMany({
    where: { userId: actor.userId, ...(type ? { type } : {}) },
    orderBy: { position: "asc" },
  });
  return links.map(serializeBlock);
}

export async function getBlock(actor: ApiActor, id: string) {
  return serializeBlock(await ownBlock(actor, id));
}

const iso = z.string().datetime({ offset: true }).nullable().optional();

export const blockCreateSchema = z.object({
  type: z.enum(BLOCK_TYPES),
  title: z.string().max(100).default(""),
  url: linkUrlSchema.optional(),
  enabled: z.boolean().default(true),
  startsAt: iso,
  endsAt: iso,
  data: z.record(z.string(), z.unknown()).optional(),
});

export const blockUpdateSchema = z.object({
  title: z.string().max(100).optional(),
  url: linkUrlSchema.optional(),
  enabled: z.boolean().optional(),
  startsAt: iso,
  endsAt: iso,
  data: z.record(z.string(), z.unknown()).optional(),
}).strict();

/** At most MAX_FEATURED_LINKS featured links per page. */
async function checkFeatured(actor: ApiActor, type: string, metadata: unknown, exceptId?: string) {
  if (!isFeaturedLink({ type, metadata })) return;
  if ((await db.link.count({ where: featuredLinksWhere(actor.userId, exceptId) })) >= MAX_FEATURED_LINKS) {
    throw new ApiError(409, `At most ${MAX_FEATURED_LINKS} links can be featured: set data.featured to false on another link first`);
  }
}

function checkSchedule(start: Date | null | undefined, end: Date | null | undefined) {
  if (start && end && end <= start) throw new ApiError(422, "endsAt must be after startsAt");
}

export async function createBlock(actor: ApiActor, input: unknown) {
  const parsed = blockCreateSchema.safeParse(input);
  if (!parsed.success) throw new ApiError(422, issue(parsed.error));
  const { type, title, url, enabled, startsAt, endsAt, data } = parsed.data;
  requireScope(actor, scopeForBlockType(type));
  if (type === "link" && !url) throw new ApiError(422, "url is required for a link block");
  if (url && !URL_TYPES.has(type)) throw new ApiError(422, "url can only be set on a link, booking, review or payment block");
  if (!title.trim() && !OPTIONAL_TITLE_TYPES.has(type)) throw new ApiError(422, "title is required for this block type");
  const start = startsAt ? new Date(startsAt) : null;
  const end = endsAt ? new Date(endsAt) : null;
  checkSchedule(start, end);

  const count = await db.link.count({ where: { userId: actor.userId } });
  if (count >= MAX_BLOCKS_PER_PAGE) throw new ApiError(422, `Too many blocks on this page (${MAX_BLOCKS_PER_PAGE} max)`);
  const max = await db.link.aggregate({ where: { userId: actor.userId }, _max: { position: true } });
  const defaults = defaultBlockMetadata(type);
  const metadata = data ? nextBlockData(type, defaults, data) : defaults;
  await checkFeatured(actor, type, metadata);

  const link = await db.link.create({
    data: {
      userId: actor.userId,
      type,
      title,
      url: url ?? null,
      enabled,
      startsAt: start,
      endsAt: end,
      metadata,
      position: (max._max.position ?? -1) + 1,
    },
  });
  await changed(actor, { action: "block.created", block: { id: link.id, type: link.type, title: link.title } });
  return serializeBlock(link);
}

export async function updateBlock(actor: ApiActor, id: string, input: unknown) {
  const existing = await ownBlock(actor, id);
  requireScope(actor, scopeForBlockType(existing.type));
  const parsed = blockUpdateSchema.safeParse(input);
  if (!parsed.success) throw new ApiError(422, issue(parsed.error));
  const { data, startsAt, endsAt, ...rest } = parsed.data;
  if (rest.title !== undefined && !rest.title.trim() && !OPTIONAL_TITLE_TYPES.has(existing.type)) {
    throw new ApiError(422, "title is required for this block type");
  }
  if (rest.url !== undefined && !URL_TYPES.has(existing.type)) throw new ApiError(422, "url can only be set on a link, booking, review or payment block");

  const schedule: { startsAt?: Date | null; endsAt?: Date | null } = {};
  if (startsAt !== undefined) schedule.startsAt = startsAt ? new Date(startsAt) : null;
  if (endsAt !== undefined) schedule.endsAt = endsAt ? new Date(endsAt) : null;
  checkSchedule(
    schedule.startsAt !== undefined ? schedule.startsAt : existing.startsAt,
    schedule.endsAt !== undefined ? schedule.endsAt : existing.endsAt,
  );

  // A synced block gets these fields from the outside service: an API change would be overwritten.
  if (data && parseSyncMarker(existing.metadata) && (SYNCED_FIELDS[existing.type] ?? []).some((f) => f in data)) {
    throw new ApiError(409, "This block is synced with an outside service (calendar, HelloAsso or Google listing): change it there, or stop the sync in the dashboard");
  }
  const metadata = data ? nextBlockData(existing.type, existing.metadata, data, id) : undefined;
  if (metadata && !isFeaturedLink(existing)) await checkFeatured(actor, existing.type, metadata, id);
  const link = await db.link.update({
    where: { id },
    data: { ...rest, ...schedule, ...(metadata ? { metadata } : {}), isExample: false },
  });
  if (existing.type === "menu" && metadata) await pruneMenuPhotos(id, metadata);
  await changed(actor, { action: "block.updated", block: { id, type: link.type, title: link.title } });
  return serializeBlock(link);
}

export async function deleteBlock(actor: ApiActor, id: string) {
  const existing = await ownBlock(actor, id);
  requireScope(actor, scopeForBlockType(existing.type));
  await db.link.delete({ where: { id } });
  if (existing.type === "menu") await removeMenuPhotos(id);
  await changed(actor, { action: "block.deleted", block: { id, type: existing.type, title: existing.title } });
}

export async function reorderBlocks(actor: ApiActor, input: unknown) {
  requireScope(actor, "blocks");
  const parsed = z.object({ ids: z.array(z.string()).min(1).max(200) }).safeParse(input);
  if (!parsed.success) throw new ApiError(422, issue(parsed.error));
  const ids = [...new Set(parsed.data.ids)];
  const all = await db.link.findMany({ where: { userId: actor.userId }, select: { id: true } });
  const owned = new Set(all.map((l) => l.id));
  if (ids.length !== all.length || ids.some((id) => !owned.has(id))) {
    throw new ApiError(422, "ids must list every block of the page exactly once");
  }
  await db.$transaction(ids.map((id, position) => db.link.update({ where: { id }, data: { position } })));
  await changed(actor, { action: "blocks.reordered" });
  return listBlocks(actor);
}

/** Adds one event to an "events" block (handy from n8n or an agent). */
export async function addEvent(actor: ApiActor, id: string, input: unknown) {
  const existing = await ownBlock(actor, id);
  if (existing.type !== "events") throw new ApiError(422, "This block is not an events block");
  requireScope(actor, "events");
  const parsed = eventSchema.safeParse(input);
  if (!parsed.success) throw new ApiError(422, issue(parsed.error));
  const { events } = parseEventsData(existing.metadata);
  if (events.length >= EVENTS_LIMITS.events) throw new ApiError(422, `An events block holds ${EVENTS_LIMITS.events} dates at most`);
  return updateBlock(actor, id, { data: { events: [...events, parsed.data] } });
}

/** Removes the events of a date (and optionally a title) from an "events" block. */
export async function removeEvents(actor: ApiActor, id: string, match: { date: string; title?: string }) {
  const existing = await ownBlock(actor, id);
  if (existing.type !== "events") throw new ApiError(422, "This block is not an events block");
  requireScope(actor, "events");
  const { events } = parseEventsData(existing.metadata);
  const kept = events.filter((e) => !(e.date === match.date && (!match.title || e.title.toLowerCase() === match.title.toLowerCase())));
  if (kept.length === events.length) throw new ApiError(404, "No matching event");
  return updateBlock(actor, id, { data: { events: kept } });
}

/** Adds an exceptional closure (holidays, works…) to an "hours" block. */
export async function addClosure(actor: ApiActor, id: string, input: unknown) {
  const existing = await ownBlock(actor, id);
  if (existing.type !== "hours") throw new ApiError(422, "This block is not an opening hours block");
  requireScope(actor, "hours");
  const parsed = closureSchema.safeParse(input);
  if (!parsed.success) throw new ApiError(422, issue(parsed.error));
  // Past closures are dropped to make room (10 max).
  const today = new Date().toISOString().slice(0, 10);
  const closures = parseClosures(existing.metadata).filter((c) => c.to >= today);
  if (closures.length >= 10) throw new ApiError(422, "An opening hours block holds 10 closures at most");
  return updateBlock(actor, id, { data: { closures: [...closures, parsed.data] } });
}

/** Removes the closures starting on a date from an "hours" block. */
export async function removeClosures(actor: ApiActor, id: string, from: string) {
  const existing = await ownBlock(actor, id);
  if (existing.type !== "hours") throw new ApiError(422, "This block is not an opening hours block");
  requireScope(actor, "hours");
  const closures = parseClosures(existing.metadata);
  const kept = closures.filter((c) => c.from !== from);
  if (kept.length === closures.length) throw new ApiError(404, "No closure starts on this date");
  return updateBlock(actor, id, { data: { closures: kept } });
}
