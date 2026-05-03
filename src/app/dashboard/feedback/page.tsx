import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { FeedbackClient } from "./_components/FeedbackClient";

export const metadata: Metadata = { title: "Retours" };

export default async function FeedbackPage() {
  const session = await auth();
  if (!session) redirect("/login");

  const feedbacks = await db.feedback.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });

  return <FeedbackClient feedbacks={feedbacks} />;
}
