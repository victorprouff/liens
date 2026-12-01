import Link from "next/link";
import { Logo } from "@/components/Logo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";

/** Frame shared by the forgotten / reset password pages (same look as the login page). */
export function AuthCard({ subtitle, backLabel, children }: { subtitle: string; backLabel: string; children: React.ReactNode }) {
  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950 px-4">
      <div className="w-full max-w-sm space-y-8">
        <div className="flex flex-col items-center gap-3">
          <Logo size={52} textClassName="text-3xl font-bold text-gray-900 dark:text-gray-100" />
          <p className="text-gray-500 dark:text-gray-400 text-center">{subtitle}</p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-8 space-y-6">{children}</div>
        <div className="flex items-center justify-between">
          <Link href="/login" className="text-sm text-gray-500 dark:text-gray-400 underline hover:text-gray-900 dark:hover:text-gray-100 transition-colors">
            {backLabel}
          </Link>
          <LanguageSwitcher />
        </div>
      </div>
    </main>
  );
}
