"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { revalidateProfile } from "@/lib/public-profile";
import { notifyPageChange } from "@/lib/api/webhooks";
import { EMPTY_LEGAL_NOTICE, legalNoticeSchema, toStoredLegalNotice } from "@/lib/legal-notice";

/** Saves the legal notice of the page; an empty form removes it. */
export async function saveLegalNoticeAction(input: unknown): Promise<{ ok: boolean }> {
  const session = await auth();
  if (!session) redirect("/login");
  const parsed = legalNoticeSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const notice = toStoredLegalNotice({ ...EMPTY_LEGAL_NOTICE, ...parsed.data });
  const user = await db.user.update({
    where: { id: session.user.id },
    // Cleared: {} rather than null, so the form doesn't suggest values again.
    data: { legalNotice: notice ?? {} },
    select: { username: true },
  });
  revalidateProfile(user.username);
  revalidatePath("/dashboard/settings/legal");
  notifyPageChange(session.user.id, { action: "profile.updated", source: { type: "dashboard" } });
  return { ok: true };
}
