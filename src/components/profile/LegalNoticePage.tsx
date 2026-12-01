import type React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getTheme, buildCustomThemeVars, type CustomThemeData } from "@/lib/themes";
import { getPublicProfile } from "@/lib/public-profile";
import { getPageHost, hasLegalNotice, legalNoticeUrl, parseLegalNotice } from "@/lib/legal-notice";
import { mailtoHref, telHref } from "@/lib/contact";
import { PAGE_FONT_CLASS } from "@/lib/page-fonts";
import { parsePageStyle, DEFAULT_PAGE_STYLE } from "@/lib/page-style";

export async function buildLegalNoticeMetadata(username: string, profileUrl: string): Promise<Metadata> {
  const [user, t] = await Promise.all([getPublicProfile(username), getTranslations("legalNotice")]);
  if (!user || !hasLegalNotice(user.legalNotice)) return {};
  return {
    title: { absolute: `${t("title")} · ${user.displayName ?? username}` },
    alternates: { canonical: legalNoticeUrl(profileUrl) },
    robots: { index: false, follow: true },
  };
}

/** Legal notice of a public page, in the page's own theme. */
export async function LegalNoticePage({ username, profileUrl }: { username: string; profileUrl: string }) {
  const [user, t] = await Promise.all([getPublicProfile(username), getTranslations("legalNotice")]);
  if (!user || !hasLegalNotice(user.legalNotice)) notFound();

  const n = parseLegalNotice(user.legalNotice);
  const host = getPageHost();
  const theme = getTheme(user.theme);
  const customTheme: CustomThemeData | undefined = user.theme === "custom" ? {
    bgColor: user.customBgColor,
    bgImage: user.customBgImage,
    textColor: user.customTextColor,
    buttonColor: user.customButtonColor,
    buttonTextColor: user.customButtonTextColor,
  } : undefined;
  const font = PAGE_FONT_CLASS[(user.isPremium ? parsePageStyle(user) : DEFAULT_PAGE_STYLE).fontFamily];
  const mail = mailtoHref(n.email);
  const tel = telHref(n.phone);

  const row = (label: string, value: React.ReactNode) =>
    value ? (
      <p>
        <span className={`font-medium ${theme.text}`}>{label} : </span>
        {value}
      </p>
    ) : null;

  return (
    <main
      className={`min-h-screen ${theme.bg} py-16 px-4 ${font}`}
      style={customTheme ? buildCustomThemeVars(customTheme) as React.CSSProperties : undefined}
    >
      <div className={`w-full max-w-xl mx-auto rounded-2xl px-6 py-8 space-y-8 ${theme.card}`}>
        <div className="space-y-2">
          <a href={profileUrl.replace(/\/$/, "") || "/"} className={`text-sm ${theme.subtext} hover:underline`}>
            ← {t("back", { name: user.displayName ?? username })}
          </a>
          <h1 className={`text-2xl font-bold ${theme.text}`}>{t("title")}</h1>
        </div>

        <section className={`space-y-1.5 text-sm ${theme.subtext}`}>
          <h2 className={`text-base font-semibold ${theme.text}`}>{t("publisherTitle")}</h2>
          <p className={`font-medium ${theme.text}`}>{n.name}</p>
          {n.legalForm && <p>{n.legalForm}</p>}
          {n.address && <p className="whitespace-pre-line">{n.address}</p>}
          {row(t("fields.registration"), n.registration)}
          {row(t("fields.vat"), n.vat)}
          {row(t("fields.director"), n.director || n.name)}
          {row(t("fields.email"), mail ? <a href={mail} className="underline">{n.email}</a> : n.email)}
          {row(t("fields.phone"), tel ? <a href={tel} className="underline">{n.phone}</a> : n.phone)}
          {n.extra && <p className="whitespace-pre-line pt-2">{n.extra}</p>}
        </section>

        {(host.operator || host.infraName) && (
          <section className={`space-y-1.5 text-sm ${theme.subtext}`}>
            <h2 className={`text-base font-semibold ${theme.text}`}>{t("hostTitle")}</h2>
            {host.operator && (
              <>
                <p className={`font-medium ${theme.text}`}>{host.operator}{t("hostService")}</p>
                {host.operatorAddress && <p>{host.operatorAddress}</p>}
                {host.contact && <p><a href={`mailto:${host.contact}`} className="underline">{host.contact}</a></p>}
              </>
            )}
            {host.infraName && (
              <p className={host.operator ? "pt-1" : ""}>
                {host.operator ? t("hostInfra", { name: host.infraName }) : <span className={`font-medium ${theme.text}`}>{host.infraName}</span>}
                {host.infraAddress && <>{" — "}{host.infraAddress}</>}
              </p>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
