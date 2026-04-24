import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { NextResponse } from "next/server";
import { z } from "zod";
import { THEMES } from "@/lib/themes";

const schema = z.object({
  displayName: z.string().max(60).optional(),
  bio: z.string().max(300).optional(),
  avatarUrl: z.string().url().optional().or(z.literal("")),
  theme: z.enum(Object.keys(THEMES) as [string, ...string[]]).optional(),
});

export async function PATCH(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });
  }

  const user = await db.user.update({
    where: { id: session.user.id },
    data: parsed.data,
    select: { displayName: true, bio: true, avatarUrl: true, theme: true },
  });

  return NextResponse.json(user);
}
