import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { NextResponse } from "next/server";
import { z } from "zod";

const createSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("link"),
    title: z.string().min(1).max(100),
    url: z.string().url(),
  }),
  z.object({
    type: z.literal("separator"),
    title: z.string().max(100).default(""),
  }),
]);

export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const links = await db.link.findMany({
    where: { userId: session.user.id },
    orderBy: { position: "asc" },
    include: { _count: { select: { clicks: true } } },
  });

  return NextResponse.json(links);
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  // default type to "link" for backwards compatibility
  const parsed = createSchema.safeParse({ type: "link", ...body });
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });
  }

  const maxPosition = await db.link.aggregate({
    where: { userId: session.user.id },
    _max: { position: true },
  });

  const data = parsed.data;
  const link = await db.link.create({
    data: {
      userId: session.user.id,
      type: data.type,
      title: data.title,
      url: data.type === "link" ? data.url : null,
      position: (maxPosition._max.position ?? -1) + 1,
    },
  });

  return NextResponse.json(link, { status: 201 });
}
