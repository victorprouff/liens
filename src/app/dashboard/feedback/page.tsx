import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { FeedbackClient, type FeedbackType } from "./_components/FeedbackClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("feedback");
  return { title: t("metaTitle") };
}

const TYPES: FeedbackType[] = ["missing", "feature", "bug"];

export default async function FeedbackPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const session = await auth();
  if (!session) redirect("/login");

  const { type } = await searchParams;
  const feedbacks = await db.feedback.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });

  return (
    <FeedbackClient
      feedbacks={feedbacks}
      // The personal note from the founder only makes sense on liens.app itself, not on a self-hosted copy.
      personal={process.env.MULTI_TENANT === "true"}
      initialType={TYPES.includes(type as FeedbackType) ? (type as FeedbackType) : "missing"}
    />
  );
}
