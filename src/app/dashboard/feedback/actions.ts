"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { sendMail, adminEmail } from "@/lib/mailer";

const schema = z.object({
  type: z.enum(["bug", "feature"]),
  title: z.string().min(5).max(120),
  description: z.string().min(10).max(2000),
});

export type FeedbackState = { error: string } | { success: true } | null;

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://liens.app";

export async function submitFeedback(
  _prev: FeedbackState,
  formData: FormData
): Promise<FeedbackState> {
  const session = await auth();
  if (!session) redirect("/login");

  const parsed = schema.safeParse({
    type: formData.get("type"),
    title: formData.get("title"),
    description: formData.get("description"),
  });
  if (!parsed.success) return { error: "invalidForm" };

  await db.feedback.create({
    data: { userId: session.user.id, ...parsed.data },
  });

  if (adminEmail) {
    const typeLabel = parsed.data.type === "bug" ? "🐛 Bug" : "✨ Amélioration";
    sendMail({
      to: adminEmail,
      subject: `[liens.app] Nouveau retour — ${parsed.data.title}`,
      text: `${typeLabel} de @${session.user.username}\n\n${parsed.data.description}\n\nGérer : ${appUrl}/dashboard/admin/feedback`,
    }).catch(() => {});
  }

  revalidatePath("/dashboard/feedback");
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
