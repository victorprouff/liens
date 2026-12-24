import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { CopyButton } from "@/app/dashboard/share/_components/CopyButton";
import { EmailCheckNotice } from "@/components/dashboard/EmailCheckNotice";
import { Logo } from "@/components/Logo";
import { auth } from "@/lib/auth";
import { getPublicProfileUrl } from "@/lib/custom-domain";
import { pickMessages } from "@/lib/client-messages";
import { db } from "@/lib/db";
import { awaitsEmailCheck } from "@/lib/email-check";
import { socialIdFromUrl } from "@/lib/linktree-import";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("start.done");
  return { title: t("title"), robots: { index: false, follow: false } };
}

const GUIDES = [
  { id: "instagram", name: "Instagram", steps: 3 },
  { id: "tiktok", name: "TikTok", steps: 3 },
] as const;

/** Last screen of the guided start: the address of the page and where to put it. */
export default async function StartDonePage() {
  const session = await auth();
  if (!session) redirect("/login");
  const [user, t, messages] = await Promise.all([
    db.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, username: true, email: true, emailVerified: true, emailCheckRequired: true, links: { where: { type: "link" }, select: { url: true } } },
    }),
    getTranslations("start.done"),
    getMessages(),
  ]);
  if (!user) redirect("/login");

  const url = await getPublicProfileUrl(user);
  const waiting = awaitsEmailCheck(user);
  const used = new Set(user.links.map((l) => (l.url ? socialIdFromUrl(l.url) : null)));

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-950 px-4 py-6">
      <div className="mx-auto max-w-xl space-y-8">
        <Logo size={28} textClassName="text-lg font-semibold text-gray-900 dark:text-gray-100" />

        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t(waiting ? "titleWaiting" : "title")}</h1>
          <p className="mt-2 text-gray-600 dark:text-gray-400">{t(waiting ? "introWaiting" : "intro")}</p>
        </div>

        {waiting && (
          <NextIntlClientProvider messages={pickMessages(messages, ["emailCheck"])}>
            <EmailCheckNotice email={user.email} />
          </NextIntlClientProvider>
        )}

        <div className="flex flex-col gap-2 sm:flex-row [&>button]:min-h-12">
          <input
            readOnly
            value={url}
            aria-label={t("address")}
            className="min-h-12 flex-1 min-w-0 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 text-base text-gray-900 dark:text-gray-100"
          />
          <CopyButton text={url} label={t("copy")} copiedLabel={t("copied")} />
        </div>

        <div className="space-y-3">
          {GUIDES.map(({ id, name, steps }) => (
            <details key={id} open={used.has(id)} className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
              <summary className="min-h-12 cursor-pointer px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{t("putOn", { network: name })}</summary>
              <div className="px-4 pb-4 text-gray-700 dark:text-gray-300">
                <ol className="list-decimal space-y-1 pl-5">
                  {Array.from({ length: steps }, (_, i) => <li key={i}>{t(`${id}.${i}`)}</li>)}
                </ol>
                {id === "tiktok" && <p className="mt-3 text-sm text-gray-600 dark:text-gray-400">{t("tiktokNote")}</p>}
              </div>
            </details>
          ))}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          {!waiting && (
            <a
              href={url}
              target="_blank"
              rel="noopener"
              className="flex min-h-12 items-center justify-center rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-5 font-medium text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            >
              {t("view")}
            </a>
          )}
          <Link
            href="/dashboard/links"
            className="flex min-h-12 items-center justify-center rounded-lg px-5 font-medium text-gray-700 dark:text-gray-300 underline underline-offset-4 hover:text-gray-900 dark:hover:text-white"
          >
            {t("edit")}
          </Link>
        </div>
      </div>
    </main>
  );
}
