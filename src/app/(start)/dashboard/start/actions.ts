"use server";

import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { notifyPageChange } from "@/lib/api/webhooks";
import { auth } from "@/lib/auth";
import { cleanBlockMetadata, cleanSocialUrl } from "@/lib/block-metadata";
import { DEFAULT_CONTACT, mailtoHref, telHref } from "@/lib/contact";
import { db } from "@/lib/db";
import { isExampleBlock } from "@/lib/example-blocks";
import { PAGE_PURPOSES, asksContact, socialUrl } from "@/lib/guided-start";
import { revalidateProfileOf } from "@/lib/public-profile";
import { SOCIAL_NETWORKS } from "@/lib/socials";
import { PREMIUM_THEME_IDS, THEMES } from "@/lib/themes";

const schema = z.object({
  purpose: z.enum(PAGE_PURPOSES),
  socials: z.array(z.object({ id: z.string(), value: z.string().max(2000) })).max(SOCIAL_NETWORKS.length),
  website: z.string().max(2000),
  phone: z.string().trim().max(200),
  email: z.string().trim().max(200),
  displayName: z.string().trim().max(60),
  tagline: z.string().trim().max(100),
  theme: z.enum(Object.keys(THEMES) as [string, ...string[]]).refine((id) => !PREMIUM_THEME_IDS.has(id as never)),
});

export type StartInput = z.input<typeof schema>;

/** Creates the page from the answers, then shows how to share it. */
export async function finishStartAction(input: StartInput): Promise<{ error: true }> {
  const session = await auth();
  if (!session) redirect("/login");
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { error: true };
  const { purpose, socials, website, phone, email, displayName, tagline, theme } = parsed.data;
  const userId = session.user.id;
  const [t, tContact] = await Promise.all([getTranslations("start"), getTranslations("contact")]);

  const links: { type: string; title: string; url: string | null; metadata?: object }[] = [];
  const site = website.trim() ? cleanSocialUrl(website) : null;
  if (website.trim() && !site) return { error: true };
  if (site) links.push({ type: "link", title: t("links.website"), url: site });
  for (const { id, value } of socials) {
    const network = SOCIAL_NETWORKS.find((n) => n.id === id);
    const url = network && socialUrl(id, value);
    if (!url) return { error: true };
    links.push({ type: "link", title: network.name, url });
  }
  if (asksContact(purpose) && (phone || email)) {
    if ((phone && !telHref(phone)) || (email && !mailtoHref(email))) return { error: true };
    const contact = { ...DEFAULT_CONTACT, organization: displayName, phone, email };
    links.push({
      type: "contact",
      title: tContact("defaultTitle"),
      url: null,
      metadata: cleanBlockMetadata("contact", { contact, quickActions: true }, { premium: false }),
    });
  }

  await db.$transaction(async (tx) => {
    // First, so a second click waits here, then finds the blocks already there.
    await tx.user.update({
      where: { id: userId },
      data: { pagePurpose: purpose, displayName: displayName || null, tagline: tagline || null, theme, guidedStartAt: new Date() },
    });
    const existing = await tx.link.findMany({
      where: { userId },
      select: { id: true, type: true, title: true, url: true, metadata: true, isExample: true },
    });
    if (existing.some((l) => !isExampleBlock(l))) return;
    await tx.link.deleteMany({ where: { userId, id: { in: existing.map((l) => l.id) } } });
    await tx.link.createMany({ data: links.map((l, position) => ({ ...l, userId, position })) });
  });

  await revalidateProfileOf(userId);
  notifyPageChange(userId, { action: "profile.updated", source: { type: "dashboard" } });
  redirect("/dashboard/start/done");
}

/** Straight to the dashboard; the guided start won't open by itself again. */
export async function skipStartAction(): Promise<void> {
  const session = await auth();
  if (!session) redirect("/login");
  await db.user.update({ where: { id: session.user.id }, data: { guidedStartAt: new Date() } });
  redirect("/dashboard/links");
}
