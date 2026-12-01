import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET() {
  const session = await auth();
  if (!session) return new NextResponse("Unauthorized", { status: 401 });

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: {
      username: true,
      displayName: true,
      tagline: true,
      bio: true,
      avatarUrl: true,
      avatarSize: true,
      avatarZoom: true,
      avatarPosX: true,
      avatarPosY: true,
      theme: true,
      legalNotice: true,
      links: {
        orderBy: { position: "asc" },
        select: {
          type: true,
          title: true,
          url: true,
          position: true,
          enabled: true,
          showPreview: true,
          metadata: true,
          iconUrl: true,
        },
      },
    },
  });

  if (!user) return new NextResponse("Not found", { status: 404 });

  const payload = {
    version: "1",
    exportedAt: new Date().toISOString(),
    profile: {
      username: user.username,
      displayName: user.displayName,
      tagline: user.tagline,
      bio: user.bio,
      avatarUrl: user.avatarUrl,
      avatarSize: user.avatarSize,
      avatarZoom: user.avatarZoom,
      avatarPosX: user.avatarPosX,
      avatarPosY: user.avatarPosY,
      theme: user.theme,
      legalNotice: user.legalNotice,
    },
    links: user.links,
  };

  const filename = `liens-${user.username}-${new Date().toISOString().slice(0, 10)}.json`;

  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
