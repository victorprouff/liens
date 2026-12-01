import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/Logo";
import { MarketingAnalytics } from "@/components/site/MarketingAnalytics";
import { SEO_PAGES } from "@/lib/seo-pages";

export const SOURCE_CODE_URL = "https://github.com/victorprouff/liens";

const linkCls = "text-xs text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors";

/** Footer shared by the public marketing pages (home, premium, legal). Also loads their analytics. */
export async function SiteFooter() {
  const t = await getTranslations("footer");
  const isMultiTenant = process.env.MULTI_TENANT === "true";

  return (
    <footer className="border-t border-gray-100 dark:border-gray-800 py-6 px-6">
      <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
        <div className="flex items-center gap-1.5">
          <Logo size={14} showText={false} />
          <span className="text-xs text-gray-400 dark:text-gray-500">liens.app</span>
        </div>
        {isMultiTenant && <Link href="/premium" className={linkCls}>{t("premium")}</Link>}
        <Link href="/privacy" className={linkCls}>{t("privacy")}</Link>
        <Link href="/legal" className={linkCls}>{t("legal")}</Link>
        {isMultiTenant && <Link href="/terms" className={linkCls}>{t("terms")}</Link>}
        {isMultiTenant && <Link href="/refund" className={linkCls}>{t("refund")}</Link>}
        <a href={SOURCE_CODE_URL} className={linkCls} rel="noopener">{t("sourceCode")}</a>
      </div>
      {isMultiTenant && (
        <nav lang="fr" aria-label={t("forPros")} className="max-w-5xl mx-auto mt-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
          <span className="text-xs text-gray-400 dark:text-gray-500">{t("forPros")}</span>
          {SEO_PAGES.map((p) => (
            <Link key={p.path} href={`/${p.path}`} className={linkCls}>{p.navLabel}</Link>
          ))}
        </nav>
      )}
      <MarketingAnalytics />
    </footer>
  );
}
