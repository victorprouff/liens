import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { notifyPageChange } from "@/lib/api/webhooks";
import { NextResponse } from "next/server";
import { z } from "zod";
import { THEMES, PREMIUM_THEME_IDS } from "@/lib/themes";
import { RESERVED_USERNAMES } from "@/lib/reserved-usernames";
import { getPremiumStatus } from "@/lib/premium";
import { revalidateProfile } from "@/lib/public-profile";
import { BUTTON_SHAPES, BUTTON_SHADOWS, PAGE_FONTS, isDefaultPageStyle } from "@/lib/page-style";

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
    z.null(),                   // no photo (sent by the Appearance form)
  ]).optional(),
  avatarSize: z.number().int().min(40).max(256).optional(),
  avatarZoom: z.number().min(1).max(3).optional(),
  avatarPosX: z.number().min(0).max(100).optional(),
  avatarPosY: z.number().min(0).max(100).optional(),
  theme: z.enum(Object.keys(THEMES) as [string, ...string[]]).optional(),
  customBgColor: z.string().max(50).optional().nullable(),
  customBgImage: z.union([z.string().url(), z.string().startsWith("/"), z.literal(""), z.null()]).optional(),
  customTextColor: z.string().max(50).optional().nullable(),
  customButtonColor: z.string().max(50).optional().nullable(),
  customButtonTextColor: z.string().max(50).optional().nullable(),
  customCss: z.string().max(10000).optional().nullable(),
  showBranding: z.boolean().optional(),
  buttonShape: z.enum(BUTTON_SHAPES).optional(),
  buttonShadow: z.enum(BUTTON_SHADOWS).optional(),
  fontFamily: z.enum(PAGE_FONTS).optional(),
});

export async function PATCH(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Données invalides.";
    return NextResponse.json({ error: message }, { status: 422 });
  }

  const { username, ...rest } = parsed.data;

  const needsPremium =
    (rest.theme && PREMIUM_THEME_IDS.has(rest.theme as never)) ||
    rest.customBgColor || rest.customBgImage || rest.customTextColor ||
    rest.customButtonColor || rest.customButtonTextColor || rest.customCss ||
    !isDefaultPageStyle(rest);

  if (needsPremium) {
    const premium = await getPremiumStatus(session.user.id);
    if (!premium) return NextResponse.json({ error: "Fonctionnalité réservée aux comptes Premium." }, { status: 403 });
  }

  if (username) {
    if (RESERVED_USERNAMES.has(username)) {
      return NextResponse.json({ error: "Ce username est réservé." }, { status: 409 });
    }
    const existing = await db.user.findUnique({ where: { username } });
    if (existing && existing.id !== session.user.id) {
      return NextResponse.json({ error: "Ce username est déjà pris." }, { status: 409 });
    }
  }

  const previous = await db.user.findUnique({ where: { id: session.user.id }, select: { username: true } });
  const user = await db.user.update({
    where: { id: session.user.id },
    data: { ...(username ? { username } : {}), ...rest },
    select: { username: true, displayName: true, bio: true, avatarUrl: true, theme: true, customBgColor: true, customBgImage: true, customTextColor: true, customButtonColor: true, customButtonTextColor: true, customCss: true, showBranding: true },
  });
  // A new username may have a cached "not found" page.
  revalidateProfile(previous?.username, user.username);
  notifyPageChange(session.user.id, { action: "profile.updated", source: { type: "dashboard" } });

  return NextResponse.json(user);
}
