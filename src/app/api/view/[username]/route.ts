import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { ONLINE_ACCOUNT } from "@/lib/email-check";
import { rateLimit, clientIpKey } from "@/lib/rate-limit";
import { deviceOf, isBot } from "@/lib/click-stats";
import { classifyVisit } from "@/lib/visit-source";
import { isExcludedFromStats } from "@/lib/stats-exclusion";
import { requestCountry } from "@/lib/geo";

/** A visitor who reloads or comes back within this window counts once. */
const DEDUP_WINDOW_MS = 30 * 60_000;

/** Hostname of the page itself, which may report to another address (lib/track-click.ts). */
function pageHost(h: Headers): string | null {
  try {
    return new URL(h.get("origin") ?? "").hostname;
  } catch {
    return h.get("host")?.split(":")[0] ?? null;
  }
}

/**
 * Counts one visit of a public page. Called by the page itself once loaded,
 * so the page stays static. Nothing identifying is stored: the IP and
 * user-agent are only hashed in memory to ignore reloads, then dropped
 * (the IP also gives the country, the only part kept).
 */
export async function POST(req: Request, { params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const h = await headers();
  const userAgent = h.get("user-agent") ?? "";
  if (!userAgent || isBot(userAgent)) return new NextResponse(null, { status: 204 });

  // Abuse guard: 60 visits per page per /24 IP per minute.
  if (!rateLimit(`view:${username}:${clientIpKey(h)}`, 60, 60_000).allowed) {
    return new NextResponse(null, { status: 429 });
  }

  const rawIp = h.get("x-real-ip")?.trim() || h.get("x-forwarded-for")?.split(",").pop()?.trim() || "unknown";
  const visitor = createHash("sha256").update(`${username}|${rawIp}|${userAgent}`).digest("base64url").slice(0, 22);
  if (!rateLimit(`view-dedup:${visitor}`, 1, DEDUP_WINDOW_MS).allowed) {
    return new NextResponse(null, { status: 204 });
  }

  const user = await db.user.findUnique({ where: { username, ...ONLINE_ACCOUNT }, select: { id: true, excludedIps: true } });
  if (!user) return new NextResponse(null, { status: 404 });
  // The owner's own visits (signed in, or from an excluded IP) are not counted.
  if (await isExcludedFromStats(h, user)) return new NextResponse(null, { status: 204 });

  let body: { src?: unknown; referrer?: unknown } = {};
  try {
    body = await req.json();
  } catch {}
  // Opened from the admin's list of users: a check, not a visit.
  if (body.src === "admin") return new NextResponse(null, { status: 204 });

  const { source, refererHost } = classifyVisit({
    src: typeof body.src === "string" ? body.src : null,
    referrer: typeof body.referrer === "string" ? body.referrer.slice(0, 500) : null,
    userAgent,
    ownHost: pageHost(h),
  });

  const country = await requestCountry(h);
  await db.pageView
    .create({ data: { userId: user.id, source, refererHost, device: deviceOf(userAgent), country } })
    .catch(() => {});

  return new NextResponse(null, { status: 204 });
}
