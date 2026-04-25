import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { LinksWithPreview } from "@/components/dashboard/LinksWithPreview";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Mes liens" };

export default async function LinksPage() {
  const session = await auth();
  if (!session) redirect("/login");

  const [user, links] = await Promise.all([
    db.user.findUnique({
      where: { id: session.user.id },
      select: { username: true, displayName: true, tagline: true, bio: true, avatarUrl: true, theme: true },
    }),
    db.link.findMany({
      where: { userId: session.user.id },
      orderBy: { position: "asc" },
      include: { _count: { select: { clicks: true } } },
    }),
  ]);

  if (!user) redirect("/login");

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Mes liens</h1>
      <LinksWithPreview initialLinks={links} user={user} appUrl={appUrl} />
    </div>
  );
}
