import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { AppearanceForm } from "@/components/dashboard/AppearanceForm";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Apparence" };

export default async function AppearancePage() {
  const session = await auth();
  if (!session) redirect("/login");

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { username: true, displayName: true, bio: true, avatarUrl: true, theme: true },
  });

  if (!user) redirect("/login");

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Apparence</h1>
      <AppearanceForm user={user} appUrl={appUrl} />
    </div>
  );
}
