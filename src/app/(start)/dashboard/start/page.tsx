import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getAppUrl } from "@/lib/app-url";
import { hasOwnBlocks } from "@/lib/guided-start-status";
import { isPagePurpose } from "@/lib/guided-start";
import { GuidedStart } from "./_components/GuidedStart";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("start");
  return { title: t("metaTitle"), robots: { index: false, follow: false } };
}

/**
 * Guided start of an empty page: who it is for, the links, then the name,
 * photo and theme. In its own route group, so it doesn't get the dashboard's
 * header, tabs and banners.
 */
export default async function StartPage() {
  const session = await auth();
  if (!session) redirect("/login");

  const [user, filled, messages] = await Promise.all([
    db.user.findUnique({
      where: { id: session.user.id },
      select: { username: true, displayName: true, tagline: true, avatarUrl: true, theme: true, pagePurpose: true },
    }),
    hasOwnBlocks(session.user.id),
    getMessages(),
  ]);
  if (!user) redirect("/login");
  // A page that already has content is edited in the dashboard.
  if (filled) redirect("/dashboard/links");

  return (
    <NextIntlClientProvider messages={messages}>
      <GuidedStart
        username={user.username}
        appUrl={getAppUrl("http://localhost:3000")}
        initial={{
          purpose: isPagePurpose(user.pagePurpose) ? user.pagePurpose : null,
          displayName: user.displayName ?? "",
          tagline: user.tagline ?? "",
          avatarUrl: user.avatarUrl ?? "",
          theme: user.theme,
        }}
      />
    </NextIntlClientProvider>
  );
}
