import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { awaitsEmailCheck } from "@/lib/email-check";
import { getProfileUrl } from "@/lib/utils";
import { AdminUsersTable } from "./_components/AdminUsersTable";
import { AdminFilters } from "./_components/AdminFilters";

export const metadata: Metadata = { title: "Administration" };

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; from?: string }>;
}) {
  const [{ userId }, { q, status, from }] = await Promise.all([
    requireAdmin(),
    searchParams,
  ]);

  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const where = {
    AND: [
      ...(q ? [{
        OR: [
          { username: { contains: q, mode: "insensitive" as const } },
          { email: { contains: q, mode: "insensitive" as const } },
          { displayName: { contains: q, mode: "insensitive" as const } },
        ],
      }] : []),
      ...(status === "premium" ? [{ isPremium: true }] : []),
      ...(status === "admin" ? [{ isAdmin: true }] : []),
      ...(status === "inactive" ? [{ isActive: false }] : []),
      ...(from ? [{ createdAt: { gte: new Date(from) } }] : []),
    ],
  };

  const [users, totalCount, thisMonthCount, premiumCount, deletedCount, deletedThisMonthCount, openFeedbackCount, languageStats] = await Promise.all([
    db.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        username: true,
        email: true,
        displayName: true,
        createdAt: true,
        isActive: true,
        isPremium: true,
        isAdmin: true,
        emailVerified: true,
        emailCheckRequired: true,
        _count: { select: { links: true, clicks: true } },
      },
    }),
    db.user.count(),
    db.user.count({ where: { createdAt: { gte: startOfMonth } } }),
    db.user.count({ where: { isPremium: true } }),
    db.deletedUser.count(),
    db.deletedUser.count({ where: { deletedAt: { gte: startOfMonth } } }),
    db.feedback.count({ where: { status: "open" } }),
    db.user.groupBy({
      by: ["language"],
      _count: { language: true },
      orderBy: { _count: { language: "desc" } },
    }),
  ]);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Administration</h1>
        <Link
          href="/dashboard/admin/feedback"
          className="flex items-center gap-2 rounded-lg border border-gray-200 dark:border-gray-700 px-4 py-2 text-sm text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
        >
          Retours utilisateurs
          {openFeedbackCount > 0 && (
            <span className="rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-xs font-medium px-1.5 py-0.5">
              {openFeedbackCount}
            </span>
          )}
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Utilisateurs actifs", value: totalCount },
          { label: "Inscrits ce mois", value: thisMonthCount },
          { label: "Premium", value: premiumCount },
        ].map(({ label, value }) => (
          <div key={label} className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-5">
            <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
            <p className="mt-1 text-3xl font-bold text-gray-900 dark:text-gray-100">{value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-4">
        {[
          { label: "Comptes supprimés (total)", value: deletedCount },
          { label: "Supprimés ce mois", value: deletedThisMonthCount },
        ].map(({ label, value }) => (
          <div key={label} className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-5">
            <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
            <p className="mt-1 text-3xl font-bold text-gray-900 dark:text-gray-100">{value}</p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 space-y-3">
        <p className="text-sm text-gray-500 dark:text-gray-400">Langues</p>
        <div className="flex flex-wrap gap-2">
          {languageStats.map(({ language, _count }) => (
            <div key={language ?? "unknown"} className="flex items-center gap-2">
              <span className="text-sm font-medium text-gray-900 dark:text-gray-100 uppercase">
                {language ?? "—"}
              </span>
              <span className="rounded-full bg-gray-100 dark:bg-gray-800 px-2 py-0.5 text-xs font-medium text-gray-600 dark:text-gray-300">
                {_count.language}
              </span>
            </div>
          ))}
          {languageStats.length === 0 && (
            <p className="text-sm text-gray-400 dark:text-gray-500">Aucune donnée</p>
          )}
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <AdminFilters />
          <p className="text-sm text-gray-400 dark:text-gray-500">
            {users.length} résultat{users.length !== 1 ? "s" : ""}
          </p>
        </div>
        <AdminUsersTable users={users.map((u) => ({ ...u, pageUrl: `${getProfileUrl(u.username)}?src=admin`, awaitsEmail: awaitsEmailCheck(u) }))} currentUserId={userId} />
      </div>
    </div>
  );
}
