import type { Metadata } from "next";
import Link from "next/link";
import { getUmamiConfig } from "@/lib/umami";
import { getLocale, getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("privacy");
  return {
    title: t("title"),
    description: t("s1Text"),
  };
}

const LAST_UPDATED = "29 novembre 2026";
const contactEmail = process.env.CONTACT_EMAIL;

/** Extra sections for the hosted liens.app service (not self-hosted instances). */
function saasCopy(locale: "fr" | "en") {
  const publisher = process.env.LEGAL_PUBLISHER_NAME;
  const address = process.env.LEGAL_PUBLISHER_ADDRESS;
  const host = process.env.LEGAL_HOST_NAME;
  const umami = getUmamiConfig() !== null;
  const paddlePrivacy = "https://www.paddle.com/legal/privacy";

  if (locale === "fr") {
    return {
      controller: publisher
        ? `Pour le service liens.app, le responsable du traitement est ${publisher}${address ? `, ${address}` : ""}.`
        : null,
      title: "8. Paiement et prestataires (liens.app)",
      items: [
        { label: "Paiement :", text: "l'abonnement Premium est vendu par Paddle.com, notre revendeur officiel (Merchant of Record). Paddle collecte directement les données nécessaires au paiement et à la facturation (nom, email, pays, moyen de paiement) et les traite en tant que responsable de traitement indépendant, selon sa propre politique de confidentialité. liens.app ne reçoit jamais vos données bancaires : nous conservons uniquement les identifiants client et d'abonnement Paddle et le statut de votre abonnement, pendant la durée de vie du compte (base légale : exécution du contrat)." },
        { label: "Hébergement :", text: `l'application et sa base de données sont hébergées en France${host ? ` par ${host}` : ""}.` },
        { label: "Emails :", text: "les emails transactionnels (bienvenue, réinitialisation du mot de passe, alertes de sécurité) sont envoyés via notre prestataire d'envoi d'emails, uniquement pour faire fonctionner le service. Nous envoyons aussi, une seule fois par compte, un email pour demander ce qui manque : environ une semaine après l'inscription si la page n'a encore aucun lien, ou une fois aux comptes plus anciens (aucune relance, lien de désinscription dans l'email ; base légale : intérêt légitime à améliorer le service)." },
        ...(umami ? [{ label: "Mesure d'audience :", text: "sur les pages de présentation et d'inscription uniquement (jamais dans votre espace ni sur les pages publiques des utilisateurs), nous mesurons l'audience avec Umami, auto-hébergé et sans cookie. Les adresses IP sont tronquées avant envoi et aucune donnée ne permet de vous identifier. Le signal « Do Not Track » de votre navigateur est respecté." }] : []),
        { label: "Transferts :", text: "vos données restent dans l'Union européenne, à l'exception des données de paiement traitées par Paddle (Royaume-Uni, pays reconnu comme offrant un niveau de protection adéquat par la Commission européenne)." },
      ],
      paddleLink: "Politique de confidentialité de Paddle",
      paddlePrivacy,
    };
  }
  return {
    controller: publisher
      ? `For the liens.app service, the data controller is ${publisher}${address ? `, ${address}` : ""}.`
      : null,
    title: "8. Payment and service providers (liens.app)",
    items: [
      { label: "Payment:", text: "the Premium subscription is sold by Paddle.com, our Merchant of Record. Paddle directly collects the data needed for payment and invoicing (name, email, country, payment method) and processes it as an independent controller, under its own privacy policy. liens.app never receives your card details: we only keep your Paddle customer and subscription identifiers and your subscription status, for the lifetime of your account (legal basis: performance of the contract)." },
      { label: "Hosting:", text: `the application and its database are hosted in France${host ? ` by ${host}` : ""}.` },
      { label: "Emails:", text: "transactional emails (sign-in link, welcome, email change) are sent through our email delivery provider, only to operate the service. Once per account, we also send an email asking what is missing: about a week after signup if the page still has no links, or once to older accounts (no follow-up, unsubscribe link in the email; legal basis: legitimate interest in improving the service)." },
      ...(umami ? [{ label: "Audience measurement:", text: "on the marketing and signup pages only (never in your dashboard or on users' public pages), we measure audience with self-hosted Umami, without cookies. IP addresses are truncated before being sent and nothing identifies you. Your browser's Do Not Track setting is respected." }] : []),
      { label: "Transfers:", text: "your data stays in the European Union, except payment data processed by Paddle (United Kingdom, recognised by the European Commission as providing an adequate level of protection)." },
    ],
    paddleLink: "Paddle privacy policy",
    paddlePrivacy,
  };
}

export default async function PrivacyPage() {
  const t = await getTranslations("privacy");
  const saas = process.env.MULTI_TENANT === "true"
    ? saasCopy((await getLocale()) === "fr" ? "fr" : "en")
    : null;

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
    { label: t("s4MessagesLabel"), text: t("s4MessagesText") },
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
          {saas?.controller && <p>{saas.controller}</p>}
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

        {saas && (
          <Section title={saas.title}>
            <ul className="space-y-2 list-disc list-inside">
              {saas.items.map(({ label, text }) => (
                <li key={label}><strong>{label}</strong> {text}</li>
              ))}
            </ul>
            <p>
              <a href={saas.paddlePrivacy} className="underline hover:text-gray-900 dark:hover:text-gray-100 transition-colors" rel="noopener">
                {saas.paddleLink}
              </a>
            </p>
          </Section>
        )}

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
