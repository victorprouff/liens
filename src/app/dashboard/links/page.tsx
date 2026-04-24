import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { LinkList } from "@/components/dashboard/LinkList";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Mes liens" };

export default async function LinksPage() {
  const session = await auth();
  if (!session) redirect("/login");

  const links = await db.link.findMany({
    where: { userId: session.user.id },
    orderBy: { position: "asc" },
    include: { _count: { select: { clicks: true } } },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Mes liens</h1>
      </div>
      <LinkList initialLinks={links} userId={session.user.id} />
    </div>
  );
}
