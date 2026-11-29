import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";

const LAST_UPDATED = { fr: "29 novembre 2026", en: "29 November 2026" };
const REFUND_DAYS = 14;

type Section = { title: string; paragraphs: string[] };

function copy(locale: "fr" | "en") {
  const publisher = process.env.LEGAL_PUBLISHER_NAME;
  const contact = process.env.CONTACT_EMAIL;

  if (locale === "fr") {
    const ask = contact ? `écrivez-nous à ${contact}` : "écrivez-nous à l'adresse de contact indiquée dans les mentions légales";
    const sections: Section[] = [
      { title: "1. Satisfait ou remboursé pendant 14 jours", paragraphs: [
        `Si l'offre Premium ne vous convient pas, vous pouvez demander le remboursement intégral de votre abonnement dans les ${REFUND_DAYS} jours qui suivent votre premier paiement, que vous soyez un particulier ou un professionnel, sans avoir à vous justifier. Cela vaut pour l'abonnement mensuel comme pour l'abonnement annuel.`,
      ]},
      { title: "2. Renouvellements", paragraphs: [
        `Le renouvellement d'un abonnement annuel peut lui aussi être remboursé intégralement si vous en faites la demande dans les ${REFUND_DAYS} jours qui suivent la date de renouvellement.`,
        "Les renouvellements mensuels ne sont pas remboursés, mais vous pouvez résilier à tout moment pour éviter le prélèvement suivant.",
      ]},
      { title: "3. Comment demander un remboursement", paragraphs: [
        `Pour demander un remboursement, ${ask} en précisant l'adresse email de votre compte liens.app. Vous pouvez aussi contacter directement notre revendeur Paddle depuis le lien présent dans l'email de reçu de votre paiement, ou sur paddle.net.`,
        "Le remboursement est effectué par Paddle sur le moyen de paiement utilisé lors de l'achat. Il apparaît généralement sous 5 à 10 jours ouvrés, selon votre banque.",
      ]},
      { title: "4. Après un remboursement", paragraphs: [
        "Votre compte repasse immédiatement en offre gratuite. Rien n'est supprimé : votre page reste en ligne et vos liens sont conservés, seules les fonctionnalités Premium sont désactivées.",
      ]},
      { title: "5. Résiliation", paragraphs: [
        "Vous pouvez résilier votre abonnement à tout moment, sans frais, depuis Paramètres → Abonnement. La résiliation prend effet à la fin de la période déjà payée : vous gardez l'accès Premium jusqu'à cette date.",
      ]},
      { title: "6. Vos droits légaux", paragraphs: [
        `Cette politique s'ajoute à vos droits légaux et ne les limite pas, notamment au droit de rétractation de 14 jours dont bénéficient les consommateurs. Les paiements sont traités par Paddle.com, notre revendeur officiel (Merchant of Record), dont les conditions d'achat s'appliquent également.${publisher ? ` liens.app est édité par ${publisher}.` : ""}`,
      ]},
    ];
    return { title: "Politique de remboursement", description: `liens.app Premium : remboursement intégral sous ${REFUND_DAYS} jours, sans justification.`, updated: "Dernière mise à jour", sections, terms: "Conditions générales", privacy: "Politique de confidentialité", legal: "Mentions légales" };
  }

  const ask = contact ? `email us at ${contact}` : "email us at the contact address given in the legal notice";
  const sections: Section[] = [
    { title: "1. 14-day money-back guarantee", paragraphs: [
      `If Premium isn't right for you, you can request a full refund of your subscription within ${REFUND_DAYS} days of your first payment, whether you are an individual or a business, with no questions asked. This applies to both monthly and yearly subscriptions.`,
    ]},
    { title: "2. Renewals", paragraphs: [
      `A yearly subscription renewal can also be fully refunded if you ask within ${REFUND_DAYS} days of the renewal date.`,
      "Monthly renewals are not refunded, but you can cancel at any time to avoid the next charge.",
    ]},
    { title: "3. How to request a refund", paragraphs: [
      `To request a refund, ${ask} with the email address of your liens.app account. You can also contact our reseller Paddle directly from the link in your payment receipt email, or at paddle.net.`,
      "Refunds are issued by Paddle to the payment method used for the purchase. They usually appear within 5 to 10 business days, depending on your bank.",
    ]},
    { title: "4. After a refund", paragraphs: [
      "Your account immediately returns to the free plan. Nothing is deleted: your page stays online and your links are kept; only Premium features are disabled.",
    ]},
    { title: "5. Cancellation", paragraphs: [
      "You can cancel your subscription at any time, free of charge, from Settings → Subscription. Cancellation takes effect at the end of the period already paid: you keep Premium access until then.",
    ]},
    { title: "6. Your statutory rights", paragraphs: [
      `This policy adds to your statutory rights and does not limit them, including the 14-day right of withdrawal granted to consumers. Payments are processed by Paddle.com, our Merchant of Record, whose buyer terms also apply.${publisher ? ` liens.app is published by ${publisher}.` : ""}`,
    ]},
  ];
  return { title: "Refund policy", description: `liens.app Premium: full refund within ${REFUND_DAYS} days, no questions asked.`, updated: "Last updated", sections, terms: "Terms", privacy: "Privacy policy", legal: "Legal notice" };
}

async function getCopy() {
  const locale: "fr" | "en" = (await getLocale()) === "fr" ? "fr" : "en";
  return { locale, ...copy(locale) };
}

export async function generateMetadata(): Promise<Metadata> {
  const c = await getCopy();
  return { title: c.title, description: c.description };
}

export default async function RefundPage() {
  // Self-hosted instances have no paid plan.
  if (process.env.MULTI_TENANT !== "true") redirect("/legal");

  const c = await getCopy();

  return (
    <main className="min-h-screen bg-white dark:bg-gray-950">
      <SiteHeader />
      <div className="max-w-2xl mx-auto px-6 py-16 space-y-8 text-gray-700 dark:text-gray-300">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">{c.title}</h1>
          <p className="text-sm text-gray-400">{c.updated} : {LAST_UPDATED[c.locale]}</p>
        </div>
        {c.sections.map((s) => (
          <section key={s.title} className="space-y-2">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{s.title}</h2>
            {s.paragraphs.map((p) => <p key={p} className="text-sm leading-relaxed">{p}</p>)}
          </section>
        ))}
        <p className="text-sm flex flex-wrap gap-4 pt-4">
          <Link href="/terms" className="underline">{c.terms}</Link>
          <Link href="/privacy" className="underline">{c.privacy}</Link>
          <Link href="/legal" className="underline">{c.legal}</Link>
        </p>
      </div>
      <SiteFooter />
    </main>
  );
}
