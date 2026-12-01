import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getAppUrl } from "@/lib/app-url";
import { exchangeGoogleCode, googleConfig, listGoogleLocations } from "@/lib/sync/google";
import { encryptToken, verifyState } from "@/lib/sync/crypto";
import { runSync } from "@/lib/sync/run";

/**
 * Google sends the owner back here after consent. With a single listing the
 * block syncs right away; with several, the dashboard asks which one.
 */
export async function GET(req: Request) {
  const appUrl = getAppUrl();
  const url = new URL(req.url);
  const back = (status: string, linkId?: string) =>
    NextResponse.redirect(new URL(`/dashboard/links?sync=${status}${linkId ? `&block=${linkId}` : ""}`, appUrl));

  const session = await auth();
  if (!session) return NextResponse.redirect(new URL("/login", appUrl));
  const state = verifyState(url.searchParams.get("state") ?? "");
  if (!state || state.userId !== session.user.id) return back("error");
  if (url.searchParams.get("error")) return back("cancelled", state.linkId); // the owner clicked "Cancel"

  const cfg = googleConfig(appUrl);
  const code = url.searchParams.get("code");
  const link = await db.link.findUnique({ where: { id: state.linkId }, select: { userId: true, type: true } });
  if (!cfg || !code || !link || link.userId !== session.user.id || link.type !== "hours") return back("error");

  try {
    const tokens = await exchangeGoogleCode(cfg, code);
    if (!tokens.refreshToken) return back("error", state.linkId);
    const locations = await listGoogleLocations(tokens.accessToken);
    if (locations.length === 0) return back("no_listing", state.linkId);
    const single = locations.length === 1 ? locations[0] : null;
    const data = {
      provider: "google",
      config: single ? { locationName: single.name, locationTitle: single.title } : {},
      status: single ? "ok" : "choose",
      accessToken: encryptToken(tokens.accessToken),
      refreshToken: encryptToken(tokens.refreshToken),
      tokenExpiresAt: tokens.expiresAt,
      lastError: null,
      lastSyncAt: null,
    };
    const source = await db.syncSource.upsert({
      where: { linkId: state.linkId },
      create: { ...data, userId: session.user.id, linkId: state.linkId },
      update: data,
    });
    await runSync(source.id);
    return back(single ? "connected" : "choose", state.linkId);
  } catch (err) {
    const code = (err as { code?: string }).code;
    console.error("[sync] google callback failed:", err);
    return back(code === "api_access" ? "api_access" : "error", state.linkId);
  }
}
