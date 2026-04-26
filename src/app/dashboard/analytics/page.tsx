import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("analytics") };
}

export default async function AnalyticsPage() {
  const session = await auth();
  if (!session) redirect("/login");

  const [links, t] = await Promise.all([
    db.link.findMany({
      where: { userId: session.user.id },
      orderBy: { position: "asc" },
      include: {
        _count: { select: { clicks: true } },
      },
    }),
    getTranslations("analytics"),
  ]);

  const totalClicks = links.reduce((sum, l) => sum + l._count.clicks, 0);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">{t("pageTitle")}</h1>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label={t("totalClicks")} value={totalClicks} />
        <StatCard label={t("activeLinks")} value={links.filter((l) => l.enabled).length} />
        <StatCard label={t("totalLinks")} value={links.length} />
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50">
              <th className="text-left px-4 py-3 text-gray-500 font-medium">{t("linkColumn")}</th>
              <th className="text-right px-4 py-3 text-gray-500 font-medium">{t("clicksColumn")}</th>
            </tr>
          </thead>
          <tbody>
            {links.map((link) => (
              <tr key={link.id} className="border-b border-gray-50 last:border-0">
                <td className="px-4 py-3 text-gray-900">{link.title}</td>
                <td className="px-4 py-3 text-right font-medium tabular-nums">
                  {link._count.clicks}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <p className="text-sm text-gray-500">{label}</p>
      <p className="text-3xl font-bold text-gray-900 mt-1">{value}</p>
    </div>
  );
}
