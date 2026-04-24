import { db } from "@/lib/db";
import { NextResponse } from "next/server";
import { headers } from "next/headers";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ linkId: string }> }
) {
  const { linkId } = await params;

  const link = await db.link.findUnique({
    where: { id: linkId, enabled: true },
    select: { id: true, url: true, userId: true },
  });

  if (!link) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const headersList = await headers();
  const ip = headersList.get("x-forwarded-for")?.split(",")[0] ?? null;
  const userAgent = headersList.get("user-agent") ?? null;
  const referer = headersList.get("referer") ?? null;

  // Fire-and-forget — don't block the redirect
  db.click.create({
    data: {
      linkId: link.id,
      userId: link.userId,
      ip,
      userAgent,
      referer,
    },
  }).catch(() => {});

  return NextResponse.json({ url: link.url });
}
