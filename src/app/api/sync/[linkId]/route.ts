import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getPremiumStatus } from "@/lib/premium";
import { rateLimit } from "@/lib/rate-limit";
import { revalidateProfileOf } from "@/lib/public-profile";
import { getAppUrl } from "@/lib/app-url";
import { runSync, sourceLabel } from "@/lib/sync/run";
import { normalizeCalendarUrl } from "@/lib/sync/ical";
import { helloAssoConfig, parseHelloAssoSlug } from "@/lib/sync/helloasso";
import { googleConfig, listGoogleLocations, refreshGoogleToken } from "@/lib/sync/google";
import { decryptToken, encryptToken } from "@/lib/sync/crypto";
import { PROVIDERS_BY_TYPE, withoutSync, type SyncProvider } from "@/lib/sync/marker";

/**
 * Sync of one block with an outside service (Premium).
 * GET: status (and the Google listings to pick from) · POST: connect,
 * refresh now, pick a Google listing · DELETE: disconnect (the block keeps
 * its current content and becomes editable by hand again).
 */

type Params = { params: Promise<{ linkId: string }> };

async function ownedLink(userId: string, linkId: string) {
  const link = await db.link.findUnique({ where: { id: linkId }, include: { syncSource: true } });
  return link?.userId === userId ? link : null;
}

export async function GET(_req: Request, { params }: Params) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { linkId } = await params;
  const link = await ownedLink(session.user.id, linkId);
  if (!link) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const source = link.syncSource;

  // Google connected but listing not picked yet: list them.
  let locations: { name: string; title: string; address: string }[] | undefined;
  let error: string | null = source?.lastError ?? null;
  if (source?.provider === "google" && source.status === "choose") {
    try {
      const cfg = googleConfig(getAppUrl());
      const refresh = source.refreshToken ? decryptToken(source.refreshToken) : null;
      if (!cfg || !refresh) throw new Error("auth");
      const tokens = await refreshGoogleToken(cfg, refresh);
      await db.syncSource.update({ where: { id: source.id }, data: { accessToken: encryptToken(tokens.accessToken), tokenExpiresAt: tokens.expiresAt } });
      locations = await listGoogleLocations(tokens.accessToken);
      if (locations.length === 0) error = "not_found";
    } catch (err) {
      error = (err as { code?: string }).code ?? "auth";
    }
  }

  return NextResponse.json({
    available: {
      ical: true,
      helloasso: !!helloAssoConfig(),
      google: !!googleConfig(getAppUrl()),
    },
    source: source
      ? { provider: source.provider, status: source.status, label: sourceLabel(source.provider as SyncProvider, source.config as object), lastSyncAt: source.lastSyncAt, error }
      : null,
    locations,
  });
}

const postSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("connect"), provider: z.enum(["ical", "helloasso"]), input: z.string().min(1).max(2048) }),
  z.object({ action: z.literal("refresh") }),
  z.object({ action: z.literal("location"), name: z.string().regex(/^locations\/[\w-]+$/), title: z.string().max(200) }),
]);

export async function POST(req: Request, { params }: Params) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { linkId } = await params;
  const link = await ownedLink(session.user.id, linkId);
  if (!link) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!(await getPremiumStatus(session.user.id))) return NextResponse.json({ error: "premium" }, { status: 403 });

  const parsed = postSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 422 });
  const body = parsed.data;

  // Each action reaches an outside service: keep it reasonable.
  if (!rateLimit(`sync:${session.user.id}`, 10, 60_000).allowed) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }

  let sourceId = link.syncSource?.id;
  if (body.action === "connect") {
    if (!PROVIDERS_BY_TYPE[link.type]?.includes(body.provider)) return NextResponse.json({ error: "invalid" }, { status: 422 });
    let config: object;
    if (body.provider === "ical") {
      const url = normalizeCalendarUrl(body.input);
      if (!url) return NextResponse.json({ error: "invalid" }, { status: 422 });
      config = { url };
    } else {
      if (!helloAssoConfig()) return NextResponse.json({ error: "not_configured" }, { status: 422 });
      const slug = parseHelloAssoSlug(body.input);
      if (!slug) return NextResponse.json({ error: "invalid" }, { status: 422 });
      config = { slug };
    }
    const data = { provider: body.provider, config, status: "ok", lastError: null, lastSyncAt: null, accessToken: null, refreshToken: null, tokenExpiresAt: null };
    const source = await db.syncSource.upsert({
      where: { linkId: link.id },
      create: { ...data, userId: session.user.id, linkId: link.id },
      update: data,
    });
    sourceId = source.id;
  } else if (body.action === "location") {
    if (link.syncSource?.provider !== "google") return NextResponse.json({ error: "invalid" }, { status: 422 });
    await db.syncSource.update({
      where: { id: link.syncSource.id },
      data: { status: "ok", config: { locationName: body.name, locationTitle: body.title.trim() } },
    });
  }

  if (!sourceId) return NextResponse.json({ error: "not_connected" }, { status: 404 });
  const result = await runSync(sourceId);
  // A brand-new connection that fails is removed: the owner just retries with another link.
  if (body.action === "connect" && !result.ok) {
    await db.syncSource.delete({ where: { id: sourceId } });
    await db.link.update({ where: { id: link.id }, data: { metadata: withoutSync(link.metadata ?? {}) as object } });
    return NextResponse.json({ ok: false, error: result.error }, { status: 422 });
  }
  return NextResponse.json({ ok: result.ok, error: result.error, metadata: result.metadata });
}

export async function DELETE(_req: Request, { params }: Params) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { linkId } = await params;
  const link = await ownedLink(session.user.id, linkId);
  if (!link) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const metadata = withoutSync((link.metadata ?? {}) as Record<string, unknown>);
  await db.$transaction([
    db.syncSource.deleteMany({ where: { linkId: link.id } }),
    db.link.update({ where: { id: link.id }, data: { metadata: metadata as object } }),
  ]);
  await revalidateProfileOf(session.user.id);
  return NextResponse.json({ ok: true, metadata });
}
