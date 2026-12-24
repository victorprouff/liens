import { revalidateProfileOf } from "@/lib/public-profile";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { notifyPageChange } from "@/lib/api/webhooks";
import { NextResponse } from "next/server";
import { z } from "zod";
import { linkUrlSchema } from "@/lib/url-schema";
import { DEFAULT_HOURS } from "@/lib/hours";
import { DEFAULT_ADDRESS } from "@/lib/address";
import { DEFAULT_CONTACT } from "@/lib/contact";
import { getPremiumStatus } from "@/lib/premium";
import { MAX_BLOCKS_PER_PAGE, PREMIUM_BLOCK_TYPES } from "@/lib/block-metadata";
import { DEFAULT_MENU } from "@/lib/menu";
import { DEFAULT_CONTACT_FORM } from "@/lib/contact-form";

const createSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("link"),
    title: z.string().min(1).max(100),
    url: linkUrlSchema,
  }),
  z.object({
    type: z.literal("separator"),
    title: z.string().max(100).default(""),
  }),
  z.object({
    type: z.literal("text"),
    title: z.string().max(100).default(""),
  }),
  z.object({
    type: z.literal("hours"),
    title: z.string().max(100).default("Nos horaires"),
  }),
  z.object({
    type: z.literal("address"),
    title: z.string().max(100).default("Notre adresse"),
  }),
  z.object({
    type: z.literal("socials"),
    title: z.string().max(100).default(""),
  }),
  z.object({
    type: z.literal("contact"),
    title: z.string().max(100).default(""),
  }),
  z.object({
    type: z.literal("announcement"),
    title: z.string().min(1).max(100),
  }),
  z.object({
    type: z.literal("form"),
    title: z.string().min(1).max(100),
  }),
  z.object({
    type: z.literal("events"),
    title: z.string().min(1).max(100),
  }),
  z.object({
    type: z.literal("menu"),
    title: z.string().min(1).max(100),
  }),
  z.object({
    type: z.literal("payment"),
    title: z.string().min(1).max(100),
  }),
  z.object({
    type: z.literal("review"),
    title: z.string().min(1).max(100),
  }),
  z.object({
    type: z.literal("booking"),
    title: z.string().min(1).max(100),
  }),
  z.object({
    type: z.literal("media"),
    title: z.string().min(1).max(100),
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
  const parsed = createSchema.safeParse({ type: "link", ...body });
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Données invalides." }, { status: 422 });
  }

  if ((await db.link.count({ where: { userId: session.user.id } })) >= MAX_BLOCKS_PER_PAGE) {
    return NextResponse.json({ error: `Too many blocks on this page (${MAX_BLOCKS_PER_PAGE} max)` }, { status: 422 });
  }

  const maxPosition = await db.link.aggregate({
    where: { userId: session.user.id },
    _max: { position: true },
  });

  const data = parsed.data;
  if (PREMIUM_BLOCK_TYPES.has(data.type) && !(await getPremiumStatus(session.user.id))) {
    return NextResponse.json({ error: "Premium required" }, { status: 403 });
  }
  const link = await db.link.create({
    data: {
      userId: session.user.id,
      type: data.type,
      title: data.title,
      url: data.type === "link" ? data.url : null,
      metadata:
        data.type === "hours" ? ({ hours: DEFAULT_HOURS } as object)
        : data.type === "text" ? ({ content: "" } as object)
        : data.type === "address" ? ({ address: DEFAULT_ADDRESS } as object)
        : data.type === "socials" ? ({ socials: {} } as object)
        : data.type === "contact" ? ({ contact: DEFAULT_CONTACT, quickActions: true } as object)
        : data.type === "announcement" ? ({ message: "", tone: "theme" } as object)
        : data.type === "menu" ? ({ ...DEFAULT_MENU } as object)
        : data.type === "events" ? ({ events: [] } as object)
        : data.type === "form" ? ({ ...DEFAULT_CONTACT_FORM } as object)
        : data.type === "booking" ? ({ display: "button", mobile: "same" } as object)
        : data.type === "media" ? ({ fileUrl: null, fileType: null } as object)
        : undefined,
      position: (maxPosition._max.position ?? -1) + 1,
    },
  });

  await revalidateProfileOf(session.user.id);
  notifyPageChange(session.user.id, { action: "block.created", source: { type: "dashboard" }, block: { id: link.id, type: link.type, title: link.title } });
  return NextResponse.json(link, { status: 201 });
}
