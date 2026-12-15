import { revalidateProfileOf } from "@/lib/public-profile";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getPremiumStatus } from "@/lib/premium";
import { notifyPageChange } from "@/lib/api/webhooks";
import { NextResponse } from "next/server";
import { z } from "zod";
import { linkUrlSchema, MAX_BLOCK_METADATA_CHARS } from "@/lib/url-schema";
import { BlockMetadataError, cleanBlockMetadata, PREMIUM_BLOCK_TYPES } from "@/lib/block-metadata";
import { pruneMenuPhotos, removeMenuPhotos } from "@/lib/menu-photos";
import { keepSyncedFields } from "@/lib/sync/marker";
import { featuredLinksWhere, isFeaturedLink, MAX_FEATURED_LINKS } from "@/lib/featured-link";

const updateSchema = z.object({
  title: z.string().max(100).optional(),
  url: linkUrlSchema.optional(),
  enabled: z.boolean().optional(),
  showPreview: z.boolean().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  // Scheduling (Premium). ISO datetime, or null to clear.
  startsAt: z.string().datetime({ offset: true }).nullable().optional(),
  endsAt: z.string().datetime({ offset: true }).nullable().optional(),
});

const OPTIONAL_TITLE_TYPES = new Set(["separator", "text", "socials", "address"]);
/** Block types that open an address (the others have none). */
const URL_TYPES = new Set(["link", "booking", "review", "payment"]);

async function ownsLink(userId: string, linkId: string) {
  const link = await db.link.findUnique({ where: { id: linkId } });
  return link?.userId === userId ? link : null;
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const existing = await ownsLink(session.user.id, id);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });
  }

  const { metadata, startsAt, endsAt, ...rest } = parsed.data;
  if (metadata !== undefined && JSON.stringify(metadata).length > MAX_BLOCK_METADATA_CHARS) {
    return NextResponse.json({ error: "Block settings too large" }, { status: 413 });
  }
  // Only separators and text blocks may have no title.
  if (rest.title !== undefined && !rest.title.trim() && !OPTIONAL_TITLE_TYPES.has(existing.type)) {
    return NextResponse.json({ error: "Title required" }, { status: 422 });
  }

  const schedule: { startsAt?: Date | null; endsAt?: Date | null } = {};
  if (startsAt !== undefined) schedule.startsAt = startsAt ? new Date(startsAt) : null;
  if (endsAt !== undefined) schedule.endsAt = endsAt ? new Date(endsAt) : null;
  if ((schedule.startsAt || schedule.endsAt) && !(await getPremiumStatus(session.user.id))) {
    return NextResponse.json({ error: "Premium required" }, { status: 403 });
  }
  const start = schedule.startsAt !== undefined ? schedule.startsAt : existing.startsAt;
  const end = schedule.endsAt !== undefined ? schedule.endsAt : existing.endsAt;
  if (start && end && end <= start) {
    return NextResponse.json({ error: "endsAt must be after startsAt" }, { status: 422 });
  }

  // The content of a Premium block can only be changed by a Premium account
  // (it can still be hidden, shown or deleted).
  const premium = await getPremiumStatus(session.user.id);
  if ((metadata !== undefined || rest.title !== undefined || rest.url !== undefined) && PREMIUM_BLOCK_TYPES.has(existing.type) && !premium) {
    return NextResponse.json({ error: "Premium required" }, { status: 403 });
  }
  if (rest.url !== undefined && !URL_TYPES.has(existing.type)) {
    return NextResponse.json({ error: "url can only be set on this block type" }, { status: 422 });
  }

  // A synced block keeps what the outside service gave (and its sync status),
  // then only the settings this type uses are kept, checked and sized.
  let nextMetadata: Record<string, unknown> | undefined;
  if (metadata !== undefined) {
    try {
      nextMetadata = cleanBlockMetadata(existing.type, keepSyncedFields(existing.type, existing.metadata, metadata), { linkId: id, premium, stored: existing.metadata });
    } catch (e) {
      if (e instanceof BlockMetadataError) return NextResponse.json({ error: e.message }, { status: 422 });
      throw e;
    }
  }

  // At most MAX_FEATURED_LINKS featured links per page, or the effect is lost.
  if (nextMetadata !== undefined && isFeaturedLink({ type: existing.type, metadata: nextMetadata }) && !isFeaturedLink(existing)) {
    if ((await db.link.count({ where: featuredLinksWhere(session.user.id, id) })) >= MAX_FEATURED_LINKS) {
      return NextResponse.json({ error: "featured_limit" }, { status: 409 });
    }
  }
  const link = await db.link.update({
    where: { id },
    data: { ...rest, ...schedule, ...(nextMetadata !== undefined ? { metadata: nextMetadata as object } : {}), isExample: false },
  });
  if (existing.type === "menu" && nextMetadata !== undefined) await pruneMenuPhotos(id, nextMetadata);
  await revalidateProfileOf(session.user.id);
  notifyPageChange(session.user.id, { action: "block.updated", source: { type: "dashboard" }, block: { id, type: link.type, title: link.title } });
  return NextResponse.json(link);
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const existing = await ownsLink(session.user.id, id);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await db.link.delete({ where: { id } });
  if (existing.type === "menu") await removeMenuPhotos(id);
  await revalidateProfileOf(session.user.id);
  notifyPageChange(session.user.id, { action: "block.deleted", source: { type: "dashboard" }, block: { id, type: existing.type, title: existing.title } });
  return new NextResponse(null, { status: 204 });
}
