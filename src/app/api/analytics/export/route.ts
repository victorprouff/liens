import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getPremiumStatus } from "@/lib/premium";
import { csvField, deviceOf, isBot } from "@/lib/click-stats";

const PERIOD_DAYS: Record<string, number> = { "24h": 1, "3d": 3, "7d": 7, "30d": 30, "90d": 90, "365d": 365 };

/** CSV of the user's clicks (Premium). No IP or raw user agent: date, link, device and country only. */
export async function GET(req: Request) {
  const session = await auth();
  if (!session) return new NextResponse("Unauthorized", { status: 401 });
  if (!(await getPremiumStatus(session.user.id))) return new NextResponse("Premium required", { status: 403 });

  const period = new URL(req.url).searchParams.get("period") ?? "30d";
  const days = PERIOD_DAYS[period] ?? 30;
  const since = new Date(Date.now() - days * 86_400_000);

  const clicks = await db.click.findMany({
    where: { userId: session.user.id, clickedAt: { gte: since } },
    orderBy: { clickedAt: "asc" },
    select: { clickedAt: true, userAgent: true, country: true, link: { select: { title: true, url: true } } },
  });

  const lines = ["date,link,url,device,country"];
  for (const c of clicks) {
    if (isBot(c.userAgent)) continue;
    lines.push([c.clickedAt.toISOString(), c.link.title, c.link.url, deviceOf(c.userAgent), c.country ?? ""].map(csvField).join(","));
  }

  return new NextResponse("﻿" + lines.join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="liens-clics-${period}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
