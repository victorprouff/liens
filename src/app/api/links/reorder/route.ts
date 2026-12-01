import { revalidateProfileOf } from "@/lib/public-profile";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { notifyPageChange } from "@/lib/api/webhooks";
import { NextResponse } from "next/server";
import { z } from "zod";

const schema = z.object({
  ids: z.array(z.string()).min(1),
});

export async function POST(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });
  }

  const { ids } = parsed.data;

  // Verify all links belong to the user
  const links = await db.link.findMany({
    where: { id: { in: ids }, userId: session.user.id },
  });

  if (links.length !== ids.length) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await db.$transaction(
    ids.map((id, position) =>
      db.link.update({ where: { id }, data: { position } })
    )
  );
  await revalidateProfileOf(session.user.id);
  notifyPageChange(session.user.id, { action: "blocks.reordered", source: { type: "dashboard" } });

  return new NextResponse(null, { status: 204 });
}
