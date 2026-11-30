"use server";

import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { revalidateProfileOf } from "@/lib/public-profile";
import { parseSocialsData, SOCIAL_NETWORKS } from "@/lib/socials";
import { fetchLinktree, parseLinktreeUsername, IMPORT_MAX_ITEMS, type LinktreePreview } from "@/lib/linktree-import";

export type LinktreePreviewResult = { preview: LinktreePreview } | { error: "invalidUsername" | "rate" | "notFound" | "unreachable" | "unreadable" };

/** Reads a public Linktree page and returns what can be imported. Nothing is saved. */
export async function previewLinktreeAction(input: string): Promise<LinktreePreviewResult> {
  const session = await auth();
  if (!session) return { error: "unreachable" };
  const username = parseLinktreeUsername(String(input ?? ""));
  if (!username) return { error: "invalidUsername" };
  if (!rateLimit(`linktree:${session.user.id}`, 10, 10 * 60_000).allowed) return { error: "rate" };
  const res = await fetchLinktree(username);
  return res.ok ? { preview: res.preview } : { error: res.error };
}

const httpUrl = z.string().max(2000).regex(/^https?:\/\/\S+$/i);
const importSchema = z.object({
  items: z.array(z.discriminatedUnion("type", [
    z.object({ type: z.literal("link"), title: z.string().trim().min(1).max(100), url: httpUrl }),
    z.object({ type: z.literal("separator"), title: z.string().trim().max(100), url: z.null() }),
  ])).max(IMPORT_MAX_ITEMS),
  socials: z.record(z.string(), httpUrl).default({}),
  displayName: z.string().trim().max(60).nullable().optional(),
  bio: z.string().trim().max(600).nullable().optional(),
});

/** Adds the chosen Linktree items after the existing blocks. Existing data is never removed. */
export async function importLinktreeAction(input: unknown): Promise<{ imported: number } | { error: "invalid" }> {
  const session = await auth();
  if (!session) return { error: "invalid" };
  const parsed = importSchema.safeParse(input);
  if (!parsed.success) return { error: "invalid" };
  const { items, displayName, bio } = parsed.data;
  const userId = session.user.id;
  const knownIds = new Set(SOCIAL_NETWORKS.map((n) => n.id));
  const socials = Object.fromEntries(Object.entries(parsed.data.socials).filter(([id]) => knownIds.has(id)));

  let imported = 0;
  await db.$transaction(async (tx) => {
    const max = await tx.link.aggregate({ where: { userId }, _max: { position: true } });
    let position = (max._max.position ?? -1) + 1;

    if (items.length) {
      await tx.link.createMany({
        data: items.map((it) => ({ userId, type: it.type, title: it.title, url: it.url, position: position++ })),
      });
      imported += items.length;
    }

    if (Object.keys(socials).length) {
      // Fill the existing social icons block (without overwriting), or add one.
      const block = await tx.link.findFirst({ where: { userId, type: "socials" }, orderBy: { position: "asc" } });
      if (block) {
        const meta = (block.metadata ?? {}) as Record<string, unknown>;
        const current = parseSocialsData(block.metadata);
        const merged = { ...socials, ...Object.fromEntries(Object.entries(current).filter(([, v]) => v)) };
        await tx.link.update({ where: { id: block.id }, data: { metadata: { ...meta, socials: merged } } });
      } else {
        await tx.link.create({ data: { userId, type: "socials", title: "", metadata: { socials }, position: position++ } });
      }
      imported += Object.keys(socials).length;
    }

    if (displayName || bio) {
      await tx.user.update({
        where: { id: userId },
        data: { ...(displayName ? { displayName } : {}), ...(bio ? { bio } : {}) },
      });
    }
  });

  await revalidateProfileOf(userId);
  return { imported };
}
