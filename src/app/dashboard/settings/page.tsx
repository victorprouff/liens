import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { ChangeEmailForm } from "./_components/ChangeEmailForm";
import { ChangePasswordForm } from "./_components/ChangePasswordForm";
import { ExportImportSection } from "./_components/ExportImportSection";
import { DeleteAccountSection } from "./_components/DeleteAccountSection";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("settings") };
}

export default async function SettingsPage() {
  const session = await auth();
  if (!session) redirect("/login");

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { email: true, passwordHash: true },
  });
  if (!user) redirect("/login");

  const t = await getTranslations("settings");
  const hasPassword = !!user.passwordHash;

  return (
    <div className="max-w-xl space-y-6">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t("title")}</h1>
      <ChangeEmailForm currentEmail={user.email} hasPassword={hasPassword} />
      <ChangePasswordForm hasPassword={hasPassword} />
      <ExportImportSection />
      <DeleteAccountSection />
    </div>
  );
}
