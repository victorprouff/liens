import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db";
import { rateLimit, clientIpKey } from "@/lib/rate-limit";
import { sendMail } from "@/lib/mailer";
import { getAppUrl } from "@/lib/app-url";
import { CONTACT_FORM_LIMITS, parseContactFormData } from "@/lib/contact-form";
import { emailTranslator } from "@/lib/email-i18n";

const isMultiTenant = process.env.MULTI_TENANT === "true";
const L = CONTACT_FORM_LIMITS;

const schema = z.object({
  name: z.string().trim().min(1).max(L.name),
  email: z.string().trim().max(L.email).email().optional().or(z.literal("")),
  phone: z.string().trim().max(L.phone).regex(/^[+\d\s().-]*$/).optional().or(z.literal("")),
  message: z.string().trim().min(1).max(L.message),
  consent: z.literal(true),
  /** Honeypot: hidden field, bots fill it in. */
  website: z.string().max(0).optional().or(z.literal("")),
});

/** A visitor sends a message through a contact form block (Premium). */
export async function POST(req: Request, { params }: { params: Promise<{ linkId: string }> }) {
  const { linkId } = await params;
  const h = await headers();
  const ip = clientIpKey(h);
  if (!rateLimit(`contact:${ip}`, 5, 10 * 60_000).allowed || !rateLimit(`contact-link:${linkId}`, 50, 60 * 60_000).allowed) {
    return NextResponse.json({ error: "rate" }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    // A filled honeypot gets a fake success so bots don't adapt.
    if (body && typeof body.website === "string" && body.website) return NextResponse.json({ ok: true });
    return NextResponse.json({ error: "invalid" }, { status: 422 });
  }
  const data = parsed.data;
  if (!data.email && !data.phone) return NextResponse.json({ error: "contact" }, { status: 422 });

  const link = await db.link.findUnique({
    where: { id: linkId },
    select: { id: true, type: true, enabled: true, metadata: true, user: { select: { id: true, email: true, isActive: true, isPremium: true, language: true } } },
  });
  if (!link || link.type !== "form" || !link.enabled || !link.user.isActive || (isMultiTenant && !link.user.isPremium)) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  await db.contactMessage.create({
    data: { userId: link.user.id, linkId: link.id, name: data.name, email: data.email || null, phone: data.phone || null, message: data.message },
  });

  if (parseContactFormData(link.metadata).notify) {
    const { t } = await emailTranslator(link.user.language, "contactEmail");
    const lines = [
      t("intro", { name: data.name }),
      "",
      data.message,
      "",
      ...(data.email ? [`${t("email")} : ${data.email}`] : []),
      ...(data.phone ? [`${t("phone")} : ${data.phone}`] : []),
      "",
      t("all", { url: `${getAppUrl()}/dashboard/messages` }),
    ];
    sendMail({
      to: link.user.email,
      subject: t("subject", { name: data.name }),
      text: lines.join("\n"),
      ...(data.email ? { replyTo: data.email } : {}),
    }).catch((err) => console.error("[contact] notification failed:", err));
  }

  return NextResponse.json({ ok: true });
}
