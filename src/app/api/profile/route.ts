import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { NextResponse } from "next/server";
import { z } from "zod";
import { THEMES } from "@/lib/themes";
import { RESERVED_USERNAMES } from "@/lib/reserved-usernames";

const schema = z.object({
  username: z
    .string()
    .min(3)
    .max(30)
    .regex(/^[a-z0-9_]+$/, "Lettres minuscules, chiffres et _ uniquement")
    .optional(),
  displayName: z.string().max(60).optional(),
  tagline: z.string().max(100).optional(),
  bio: z.string().max(Number(process.env.BIO_MAX_LENGTH ?? 600)).optional(),
  avatarUrl: z.union([
    z.string().url(),           // URL externe (https://…)
    z.string().startsWith("/"), // chemin interne (/api/file/…)
    z.literal(""),
  ]).optional(),
  avatarSize: z.number().int().min(40).max(256).optional(),
  theme: z.enum(Object.keys(THEMES) as [string, ...string[]]).optional(),
});

export async function PATCH(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const message = parsed.error.errors[0]?.message ?? "Données invalides.";
    return NextResponse.json({ error: message }, { status: 422 });
  }

  const { username, ...rest } = parsed.data;

  if (username) {
    if (RESERVED_USERNAMES.has(username)) {
      return NextResponse.json({ error: "Ce username est réservé." }, { status: 409 });
    }
    const existing = await db.user.findUnique({ where: { username } });
    if (existing && existing.id !== session.user.id) {
      return NextResponse.json({ error: "Ce username est déjà pris." }, { status: 409 });
    }
  }

  const user = await db.user.update({
    where: { id: session.user.id },
    data: { ...(username ? { username } : {}), ...rest },
    select: { username: true, displayName: true, bio: true, avatarUrl: true, theme: true },
  });

  return NextResponse.json(user);
}
