import { db } from "@/lib/db";
import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { rateLimit, clientIpKey } from "@/lib/rate-limit";

function anonymizeIp(ip: string | null): string | null {
  if (!ip) return null;
  // IPv4 — zero last octet
  if (/^\d+\.\d+\.\d+\.\d+$/.test(ip)) {
    return ip.replace(/\.\d+$/, ".0");
  }
  // IPv6 — keep first 3 groups, zero the rest
  const parts = ip.split(":");
  if (parts.length === 8) {
    return parts.slice(0, 3).join(":") + ":0:0:0:0:0";
  }
  return null;
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ linkId: string }> }
) {
  const { linkId } = await params;

  const headersList = await headers();
  // 30 clicks per link per /24 IP per minute (mitigates analytics flooding)
  const ipKey = clientIpKey(headersList);
  const rl = rateLimit(`track:${linkId}:${ipKey}`, 30, 60_000);
  if (!rl.allowed) return NextResponse.json({ error: "Too many requests" }, { status: 429 });

  const link = await db.link.findUnique({
    where: { id: linkId, enabled: true },
    select: { id: true, url: true, userId: true },
  });

  if (!link) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const rawIp = headersList.get("x-forwarded-for")?.split(",")[0] ?? null;
  const ip = anonymizeIp(rawIp);
  const userAgent = headersList.get("user-agent") ?? null;
  const referer = headersList.get("referer") ?? null;

  // Fire-and-forget — don't block the redirect
  db.click.create({
    data: { linkId: link.id, userId: link.userId, ip, userAgent, referer },
  }).catch(() => {});

  return NextResponse.json({ url: link.url });
}
