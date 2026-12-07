"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { sendMail, adminEmail } from "@/lib/mailer";
import { getAppUrl } from "@/lib/app-url";

const FEEDBACK_TYPES = ["missing", "feature", "bug"] as const;

const schema = z.object({
  type: z.enum(FEEDBACK_TYPES),
  message: z.string().trim().min(3).max(2000),
});

/** Short title for the admin list, taken from the start of the message. */
function titleFrom(message: string): string {
  const line = message.split("\n").find((l) => l.trim())?.trim() ?? message;
  return line.length > 80 ? `${line.slice(0, 79).trimEnd()}…` : line;
}

const TYPE_LABELS: Record<(typeof FEEDBACK_TYPES)[number], string> = {
  missing: "🧩 Il me manque",
  feature: "💡 Idée",
  bug: "🐛 Problème",
};

export type FeedbackState = { error: string } | { success: true } | null;

const appUrl = getAppUrl();

export async function submitFeedback(
  _prev: FeedbackState,
  formData: FormData
): Promise<FeedbackState> {
  const session = await auth();
  if (!session) redirect("/login");

  const parsed = schema.safeParse({
    type: formData.get("type"),
    message: formData.get("message"),
  });
  if (!parsed.success) return { error: "invalidForm" };

  const { type, message } = parsed.data;
  const title = titleFrom(message);
  await db.feedback.create({
    data: { userId: session.user.id, type, title, description: message },
  });

  if (adminEmail) {
    sendMail({
      to: adminEmail,
      subject: `[liens.app] Nouveau retour — ${title}`,
      text: `${TYPE_LABELS[type]} — @${session.user.username}\n\n${message}\n\nGérer : ${appUrl}/dashboard/admin/feedback`,
    }).catch(() => {});
  }

  revalidatePath("/dashboard", "layout"); // also hides the "What's missing?" card
  return { success: true };
}

export async function submitUserReply(
  _prev: FeedbackState,
  formData: FormData
): Promise<FeedbackState> {
  const session = await auth();
  if (!session) redirect("/login");

  const feedbackId = formData.get("feedbackId") as string;
  const content = (formData.get("content") as string)?.trim();
  if (!feedbackId || !content || content.length < 2) return { error: "invalidForm" };

  const feedback = await db.feedback.findUnique({
    where: { id: feedbackId, userId: session.user.id },
  });
  if (!feedback) return { error: "invalidForm" };

  await db.feedbackMessage.create({
    data: { feedbackId, userId: session.user.id, content },
  });

  if (adminEmail) {
    sendMail({
      to: adminEmail,
      subject: `[liens.app] Réponse de @${session.user.username} — ${feedback.title}`,
      text: `@${session.user.username} a répondu :\n\n${content}\n\nVoir : ${appUrl}/dashboard/admin/feedback`,
    }).catch(() => {});
  }

  revalidatePath("/dashboard/feedback");
  return { success: true };
}

/**
 * "What's missing?" card: "Later" hides it for 30 days the first time,
 * then for good (it must never nag). Answering hides it too (see layout).
 */
export async function snoozeFeedbackPrompt(): Promise<void> {
  const session = await auth();
  if (!session) return;
  const user = await db.user.findUnique({ where: { id: session.user.id }, select: { feedbackPromptUntil: true } });
  const until = user?.feedbackPromptUntil ? new Date("9999-12-31T00:00:00Z") : new Date(Date.now() + 30 * 86_400_000);
  await db.user.update({ where: { id: session.user.id }, data: { feedbackPromptUntil: until } });
}
