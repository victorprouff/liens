import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { DeleteMessageButton } from "./_components/DeleteMessageButton";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("messages");
  return { title: t("pageTitle") };
}

/** Messages left through the contact form block. Opening the page marks them as read. */
export default async function MessagesPage() {
  const session = await auth();
  if (!session) redirect("/login");

  const [messages, t, locale] = await Promise.all([
    db.contactMessage.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    getTranslations("messages"),
    getLocale(),
  ]);

  const unreadIds = messages.filter((m) => !m.readAt).map((m) => m.id);
  if (unreadIds.length > 0) {
    await db.contactMessage.updateMany({ where: { id: { in: unreadIds } }, data: { readAt: new Date() } });
  }

  const fmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t("pageTitle")}</h1>
        {messages.length > 0 && (
          <a href="/api/messages/export" className="rounded-lg border border-gray-300 dark:border-gray-700 px-3 py-1.5 text-xs font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800">
            {t("export")}
          </a>
        )}
      </div>

      {messages.length === 0 ? (
        <p className="rounded-xl border border-dashed border-gray-300 dark:border-gray-700 p-8 text-center text-sm text-gray-500">{t("empty")}</p>
      ) : (
        <ul className="space-y-3">
          {messages.map((m) => (
            <li key={m.id} className={`rounded-xl border bg-white dark:bg-gray-900 p-4 space-y-2 ${unreadIds.includes(m.id) ? "border-gray-900 dark:border-gray-100" : "border-gray-200 dark:border-gray-800"}`}>
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="font-medium text-gray-900 dark:text-gray-100">{m.name}</span>
                {unreadIds.includes(m.id) && <span className="rounded-full bg-gray-900 dark:bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-white dark:text-gray-900">{t("new")}</span>}
                <span className="ml-auto text-xs text-gray-400">{fmt.format(m.createdAt)}</span>
              </div>
              <p className="whitespace-pre-line text-sm text-gray-700 dark:text-gray-300">{m.message}</p>
              <div className="flex flex-wrap items-center gap-4 text-xs">
                {m.email && <a href={`mailto:${m.email}`} className="text-gray-700 dark:text-gray-300 underline">{m.email}</a>}
                {m.phone && <a href={`tel:${m.phone.replace(/[^\d+]/g, "")}`} className="text-gray-700 dark:text-gray-300 underline">{m.phone}</a>}
                <span className="ml-auto"><DeleteMessageButton id={m.id} /></span>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-gray-400 dark:text-gray-500">{t("retention")}</p>
    </div>
  );
}
