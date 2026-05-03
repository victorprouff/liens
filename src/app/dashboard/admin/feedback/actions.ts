"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { sendMail } from "@/lib/mailer";

const VALID_STATUSES = ["open", "in_progress", "done", "closed"] as const;
const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://liens.app";

export async function submitAdminReply(
  feedbackId: string,
  content: string
): Promise<void> {
  const { userId: adminId } = await requireAdmin();

  const feedback = await db.feedback.findUnique({
    where: { id: feedbackId },
    include: { user: { select: { email: true, username: true } } },
  });
  if (!feedback || !content.trim()) return;

  await db.$transaction([
    db.feedbackMessage.create({ data: { feedbackId, userId: null, content } }),
    ...(feedback.status === "open"
      ? [db.feedback.update({ where: { id: feedbackId }, data: { status: "in_progress" } })]
      : []),
  ]);

  void adminId; // utilisé implicitement via requireAdmin

  sendMail({
    to: feedback.user.email,
    subject: `[liens.app] Réponse à votre retour — ${feedback.title}`,
    text: `Bonjour @${feedback.user.username},\n\nVoici une réponse concernant votre retour "${feedback.title}" :\n\n${content}\n\nRépondre ou voir le fil : ${appUrl}/dashboard/feedback`,
  }).catch(() => {});

  revalidatePath("/dashboard/admin/feedback");
}

export async function updateFeedbackStatus(id: string, status: string) {
  await requireAdmin();
  if (!(VALID_STATUSES as readonly string[]).includes(status)) return;
  await db.feedback.update({ where: { id }, data: { status } });
  revalidatePath("/dashboard/admin/feedback");
}

export async function deleteFeedback(id: string) {
  await requireAdmin();
  await db.feedback.delete({ where: { id } });
  revalidatePath("/dashboard/admin/feedback");
}
