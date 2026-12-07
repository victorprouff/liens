import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { OlderAccountsCampaign } from "./_components/OlderAccountsCampaign";
import { olderAccountsStats } from "@/lib/feedback-email";
import { AdminFeedbackTable } from "./_components/AdminFeedbackTable";

export const metadata: Metadata = { title: "Retours — Administration" };

const STATUS_OPTIONS = ["", "open", "in_progress", "done", "closed"] as const;
const TYPE_OPTIONS   = ["", "missing", "feature", "bug"] as const;

const STATUS_LABELS: Record<string, string> = {
  "": "Tous les statuts", open: "Ouvert", in_progress: "En cours", done: "Résolu", closed: "Fermé",
};
const TYPE_LABELS: Record<string, string> = {
  "": "Tous les types", missing: "🧩 Il me manque", feature: "💡 Idée", bug: "🐛 Problème",
};

export default async function AdminFeedbackPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; type?: string }>;
}) {
  await requireAdmin();
  const { status, type } = await searchParams;

  const rows = await db.feedback.findMany({
    where: {
      ...(status ? { status } : {}),
      ...(type   ? { type }   : {}),
    },
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { username: true, email: true } },
      messages: { orderBy: { createdAt: "asc" } },
    },
  });

  const counts = await db.feedback.groupBy({
    by: ["status"],
    _count: { status: true },
  });
  const olderStats = await olderAccountsStats();
  const openCount = counts.find((c) => c.status === "open")?._count.status ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Link href="/dashboard/admin" className="text-sm text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 transition-colors">
              ← Administration
            </Link>
          </div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mt-1">
            Retours utilisateurs
            {openCount > 0 && (
              <span className="ml-2 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-sm font-medium px-2 py-0.5">
                {openCount} ouvert{openCount > 1 ? "s" : ""}
              </span>
            )}
          </h1>
        </div>
      </div>

      {/* Filtres */}
      <div className="flex flex-wrap gap-2">
        {STATUS_OPTIONS.map((s) => (
          <Link
            key={s}
            href={`/dashboard/admin/feedback?${new URLSearchParams({ ...(s ? { status: s } : {}), ...(type ? { type } : {}) }).toString()}`}
            className={`rounded-full px-3 py-1 text-xs font-medium border transition-colors ${
              (status ?? "") === s
                ? "border-gray-900 dark:border-gray-100 bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900"
                : "border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-gray-400"
            }`}
          >
            {STATUS_LABELS[s]}
          </Link>
        ))}
        <div className="w-px bg-gray-200 dark:bg-gray-700 mx-1" />
        {TYPE_OPTIONS.map((ty) => (
          <Link
            key={ty}
            href={`/dashboard/admin/feedback?${new URLSearchParams({ ...(status ? { status } : {}), ...(ty ? { type: ty } : {}) }).toString()}`}
            className={`rounded-full px-3 py-1 text-xs font-medium border transition-colors ${
              (type ?? "") === ty
                ? "border-gray-900 dark:border-gray-100 bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900"
                : "border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-gray-400"
            }`}
          >
            {TYPE_LABELS[ty]}
          </Link>
        ))}
      </div>

      <p className="text-sm text-gray-400 dark:text-gray-500">{rows.length} résultat{rows.length !== 1 ? "s" : ""}</p>

      <OlderAccountsCampaign {...olderStats} />

      <AdminFeedbackTable rows={rows} />
    </div>
  );
}
