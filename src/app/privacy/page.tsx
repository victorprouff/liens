import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("privacy");
  return {
    title: t("title"),
    description: t("s1Text"),
  };
}

const LAST_UPDATED = "2 mai 2026";
const contactEmail = process.env.CONTACT_EMAIL;

export default async function PrivacyPage() {
  const t = await getTranslations("privacy");

  const s2Items = [
    { label: t("s2AccountLabel"), text: t("s2AccountText") },
    { label: t("s2AuthLabel"),    text: t("s2AuthText") },
    { label: t("s2AnalyticsLabel"), text: t("s2AnalyticsText") },
  ];

  const s3Rows = [
    [t("s3R1Purpose"), t("s3R1Basis")],
    [t("s3R2Purpose"), t("s3R2Basis")],
    [t("s3R3Purpose"), t("s3R3Basis")],
    [t("s3R4Purpose"), t("s3R4Basis")],
  ];

  const s4Items = [
    { label: t("s4AccountLabel"), text: t("s4AccountText") },
    { label: t("s4ClicksLabel"),  text: t("s4ClicksText") },
    { label: t("s4SessionLabel"), text: t("s4SessionText") },
    { label: t("s4DeletedLabel"), text: t("s4DeletedText") },
  ];

  const s5Items = [
    { label: t("s5AccessLabel"),      text: t("s5AccessText") },
    { label: t("s5PortabilityLabel"), text: t("s5PortabilityText") },
    { label: t("s5ErasureLabel"),     text: t("s5ErasureText") },
    { label: t("s5ObjectLabel"),      text: t("s5ObjectText") },
  ];

  const s6Items = [
    { label: t("s6SessionLabel"), code: "authjs.session-token", text: t("s6SessionText") },
    { label: t("s6LangLabel"),    code: "NEXT_LOCALE",          text: t("s6LangText") },
    { label: t("s6DarkLabel"),    code: "ADMIN_DARK",           text: t("s6DarkText") },
  ];

  return (
    <main className="min-h-screen bg-white dark:bg-gray-950 px-6 py-16">
      <div className="max-w-2xl mx-auto space-y-10 text-gray-700 dark:text-gray-300">

        <div className="space-y-2">
          <Link href="/" className="text-sm text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors">
            {t("back")}
          </Link>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">{t("title")}</h1>
          <p className="text-sm text-gray-400">{t("lastUpdated")} : {LAST_UPDATED}</p>
        </div>

        <Section title={t("s1Title")}>
          <p>{t("s1Text")}</p>
        </Section>

        <Section title={t("s2Title")}>
          <p>{t("s2Intro")}</p>
          <ul className="mt-3 space-y-2 list-disc list-inside">
            {s2Items.map(({ label, text }) => (
              <li key={label}><strong>{label}</strong> {text}</li>
            ))}
          </ul>
          <p className="mt-3">{t("s2Footer")}</p>
        </Section>

        <Section title={t("s3Title")}>
          <table className="w-full text-sm border-collapse mt-2">
            <thead>
              <tr className="border-b border-gray-200 dark:border-gray-700">
                <th className="text-left py-2 pr-4 font-medium text-gray-900 dark:text-gray-100">{t("s3Col1")}</th>
                <th className="text-left py-2 font-medium text-gray-900 dark:text-gray-100">{t("s3Col2")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {s3Rows.map(([purpose, basis]) => (
                <tr key={purpose}>
                  <td className="py-2 pr-4">{purpose}</td>
                  <td className="py-2">{basis}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>

        <Section title={t("s4Title")}>
          <ul className="space-y-2 list-disc list-inside">
            {s4Items.map(({ label, text }) => (
              <li key={label}><strong>{label}</strong> {text}</li>
            ))}
          </ul>
        </Section>

        <Section title={t("s5Title")}>
          <p>{t("s5Intro")}</p>
          <ul className="mt-3 space-y-2 list-disc list-inside">
            {s5Items.map(({ label, text }) => (
              <li key={label}><strong>{label}</strong> {text}</li>
            ))}
          </ul>
        </Section>

        <Section title={t("s6Title")}>
          <p>{t("s6Intro")}</p>
          <ul className="mt-3 space-y-2 list-disc list-inside">
            {s6Items.map(({ label, code, text }) => (
              <li key={label}><strong>{label}</strong> (<code>{code}</code>) — {text}</li>
            ))}
          </ul>
          <p className="mt-3">{t("s6Footer")}</p>
        </Section>

        <Section title={t("s7Title")}>
          {contactEmail ? (
            <p>
              {t("s7Text")}{" "}
              <a href={`mailto:${contactEmail}`} className="underline hover:text-gray-900 dark:hover:text-gray-100 transition-colors">
                {contactEmail}
              </a>
            </p>
          ) : (
            <>
              <p>{t("s7Text")}</p>
              <p className="mt-2 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20 px-4 py-3 text-amber-700 dark:text-amber-400">
                {t("contactNotConfigured")}
              </p>
            </>
          )}
        </Section>

      </div>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{title}</h2>
      <div className="space-y-2 text-sm leading-relaxed">{children}</div>
    </section>
  );
}
