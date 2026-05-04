import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { NextResponse } from "next/server";
import { z } from "zod";

const updateSchema = z.object({
  title: z.string().min(1).max(100).optional(),
  url: z.string().url().optional(),
  enabled: z.boolean().optional(),
  showPreview: z.boolean().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

async function ownsLink(userId: string, linkId: string) {
  const link = await db.link.findUnique({ where: { id: linkId } });
  return link?.userId === userId ? link : null;
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!(await ownsLink(session.user.id, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });
  }

  const { metadata, ...rest } = parsed.data;
  const link = await db.link.update({
    where: { id },
    data: { ...rest, ...(metadata !== undefined ? { metadata: metadata as object } : {}), isExample: false },
  });
  return NextResponse.json(link);
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!(await ownsLink(session.user.id, id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await db.link.delete({ where: { id } });
  return new NextResponse(null, { status: 204 });
}
