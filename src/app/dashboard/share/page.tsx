import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getPremiumStatus } from "@/lib/premium";
import {
  TXT_PREFIX,
  cnameTarget,
  getPublicProfileUrl,
  isApexDomain,
  isCustomDomainsEnabled,
  serverAddresses,
} from "@/lib/custom-domain";
import { qrSvg, qrPngDataUrl } from "@/lib/qr";
import { CopyButton } from "./_components/CopyButton";
import { CustomDomainSection } from "./_components/CustomDomainSection";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("share");
  return { title: t("title") };
}

const cardCls = "bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6";

export default async function SharePage() {
  const session = await auth();
  if (!session) redirect("/login");

  const [user, t, isPremium] = await Promise.all([
    db.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        username: true,
        customDomain: { select: { hostname: true, status: true, verifyToken: true, lastError: true } },
      },
    }),
    getTranslations("share"),
    getPremiumStatus(session.user.id),
  ]);
  if (!user) redirect("/login");

  // With an active custom domain, the address and the QR code use it.
  const profileUrl = await getPublicProfileUrl(user);
  const domainsEnabled = isCustomDomainsEnabled();
  const domain = user.customDomain;
  const serverIps = domainsEnabled && domain?.status === "pending" ? (await serverAddresses()).v4 : [];
  // The marker lets the statistics count QR scans; the page removes it from the address bar.
  const qrUrl = `${profileUrl}${profileUrl.includes("?") ? "&" : "?"}src=qr`;
  const [svg, png] = await Promise.all([qrSvg(qrUrl), qrPngDataUrl(qrUrl)]);
  const svgHref = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  const fileName = `liens-${user.username}-qr`;
  const tips = [0, 1, 2].map((i) => t(`tips.${i}`));

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">{t("title")}</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{t("subtitle")}</p>
      </div>

      {/* Public URL */}
      <section className={cardCls}>
        <h2 className="font-semibold text-gray-900 dark:text-gray-100 mb-3">{t("linkTitle")}</h2>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            readOnly
            value={profileUrl}
            aria-label={t("linkTitle")}
            className="flex-1 min-w-0 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 px-3 py-2 text-sm text-gray-700 dark:text-gray-200"
          />
          <CopyButton text={profileUrl} label={t("copy")} copiedLabel={t("copied")} />
        </div>
      </section>

      {domainsEnabled && (
        <CustomDomainSection
          isPremium={isPremium}
          domain={
            domain
              ? {
                  hostname: domain.hostname,
                  status: domain.status as "pending" | "provisioning" | "active",
                  verifyToken: domain.verifyToken,
                  lastError: domain.lastError,
                  isApex: isApexDomain(domain.hostname),
                }
              : null
          }
          cnameTarget={cnameTarget()}
          serverIps={serverIps}
          txtPrefix={TXT_PREFIX}
        />
      )}

      {/* QR code */}
      <section className={`${cardCls} flex flex-col sm:flex-row gap-6 items-center sm:items-start`}>
        <div
          className="w-48 h-48 shrink-0 rounded-lg overflow-hidden ring-1 ring-gray-200 dark:ring-gray-700 bg-white [&>svg]:w-full [&>svg]:h-full"
          role="img"
          aria-label={t("qrAlt", { url: profileUrl })}
          // SVG generated server-side by the qrcode library from our own URL.
          dangerouslySetInnerHTML={{ __html: svg }}
        />
        <div className="space-y-4 w-full">
          <div>
            <h2 className="font-semibold text-gray-900 dark:text-gray-100">{t("qrTitle")}</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{t("qrDescription")}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href={svgHref}
              download={`${fileName}.svg`}
              className="rounded-lg bg-gray-900 dark:bg-white px-4 py-2 text-sm font-medium text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-gray-100 transition-colors"
            >
              {t("downloadSvg")}
            </a>
            <a
              href={png}
              download={`${fileName}.png`}
              className="rounded-lg border border-gray-200 dark:border-gray-700 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
            >
              {t("downloadPng")}
            </a>
          </div>
          <p className="text-xs text-gray-400 dark:text-gray-500">{t("formatHint")}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">{t("qrTracking")}</p>
        </div>
      </section>

      {/* Tips */}
      <section className={cardCls}>
        <h2 className="font-semibold text-gray-900 dark:text-gray-100 mb-3">{t("tipsTitle")}</h2>
        <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-300 list-disc list-inside">
          {tips.map((tip) => <li key={tip}>{tip}</li>)}
        </ul>
      </section>
    </div>
  );
}
