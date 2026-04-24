import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { db } from "@/lib/db";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session) redirect("/login");

  // Read username from DB so the link stays accurate after a username change
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { username: true },
  });

  if (!user) redirect("/login");

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link href="/dashboard" className="font-semibold text-gray-900">
            liens.app
          </Link>
          <nav className="flex items-center gap-6 text-sm text-gray-600">
            <Link href="/dashboard/links" className="hover:text-gray-900">Liens</Link>
            <Link href="/dashboard/appearance" className="hover:text-gray-900">Apparence</Link>
            <Link href="/dashboard/analytics" className="hover:text-gray-900">Analytics</Link>
            <Link
              href={`/${user.username}`}
              target="_blank"
              className="hover:text-gray-900"
            >
              Voir ma page ↗
            </Link>
            <SignOutButton />
          </nav>
        </div>
      </header>
      <main className="max-w-4xl mx-auto px-4 py-8">{children}</main>
    </div>
  );
}
