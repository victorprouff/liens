import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { PRICING, formatPrice } from "@/lib/pricing";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";

const LAST_UPDATED = { fr: "29 novembre 2026", en: "29 November 2026" };
const REFUND_DAYS = 14;

type Section = { title: string; paragraphs: string[] };

function copy(locale: "fr" | "en", monthly: string, yearly: string) {
  const publisher = process.env.LEGAL_PUBLISHER_NAME ?? "l'éditeur";
  const contact = process.env.CONTACT_EMAIL;

  if (locale === "fr") {
    const sections: Section[] = [
      { title: "1. Objet", paragraphs: [
        `Les présentes conditions générales d'utilisation et de vente (« CGV ») encadrent l'utilisation du service liens.app, édité par ${publisher}, qui permet de créer une page publique regroupant des liens et des informations (horaires, adresse, réseaux sociaux, médias). En créant un compte, vous acceptez ces conditions.`,
      ]},
      { title: "2. Compte", paragraphs: [
        "Vous devez fournir une adresse email valide et garder vos identifiants confidentiels. Vous êtes responsable de l'activité de votre compte et des contenus publiés sur votre page.",
        "Vous pouvez supprimer votre compte à tout moment depuis les paramètres. Vos données sont alors effacées, comme décrit dans la politique de confidentialité.",
      ]},
      { title: "3. Offre gratuite et offre Premium", paragraphs: [
        "L'offre gratuite donne accès sans limite de durée aux fonctionnalités de base : liens illimités, blocs, thèmes gratuits et statistiques de clics.",
        `L'offre Premium est un abonnement payant qui débloque des fonctionnalités supplémentaires, décrites sur la page Premium. Elle est proposée au prix de ${monthly} par mois ou ${yearly} par an, toutes taxes comprises. Le prix applicable est celui affiché au moment de la souscription.`,
      ]},
      { title: "4. Paiement et facturation", paragraphs: [
        "Notre processus de commande est assuré par notre revendeur en ligne Paddle.com, qui agit en tant que revendeur officiel (« Merchant of Record ») pour toutes nos commandes : il encaisse le paiement, applique la TVA du pays de résidence de l'acheteur et émet la facture. Ses propres conditions d'achat s'appliquent en complément des présentes. liens.app n'a jamais accès à vos données bancaires.",
      ]},
      { title: "5. Durée, renouvellement et résiliation", paragraphs: [
        "L'abonnement est conclu pour la période choisie (un mois ou un an) et se renouvelle automatiquement pour une période identique, sauf résiliation.",
        "Vous pouvez résilier à tout moment depuis votre espace, sans frais. La résiliation prend effet à la fin de la période en cours, déjà payée : vous gardez l'accès Premium jusqu'à cette date.",
      ]},
      { title: "6. Droit de rétractation et remboursement", paragraphs: [
        `Vous pouvez demander le remboursement intégral de votre abonnement dans les ${REFUND_DAYS} jours qui suivent votre premier paiement, que vous soyez un particulier ou un professionnel, sans avoir à vous justifier. Il suffit d'en faire la demande ${contact ? `à ${contact}` : "via l'adresse de contact indiquée dans les mentions légales"}. Le renouvellement d'un abonnement annuel est remboursable dans les mêmes conditions dans les ${REFUND_DAYS} jours qui suivent la date de renouvellement.`,
        "Au-delà, les périodes entamées ne sont pas remboursées, mais vous pouvez résilier pour éviter le renouvellement suivant. Le détail figure dans la politique de remboursement.",
      ]},
      { title: "7. Fin de l'abonnement", paragraphs: [
        "À la fin de l'abonnement, votre compte repasse automatiquement en offre gratuite. Rien n'est supprimé : votre page reste en ligne, les fonctionnalités Premium sont simplement désactivées (le thème Premium est remplacé par un thème gratuit, les blocs Premium sont masqués) et retrouvent leur état si vous vous réabonnez.",
      ]},
      { title: "8. Contenus interdits", paragraphs: [
        "Il est interdit de publier des contenus illicites, trompeurs ou dangereux, notamment : hameçonnage, logiciels malveillants, arnaques, incitation à la haine ou à la violence, contenus portant atteinte aux droits de tiers ou contenus pédopornographiques.",
        "En cas de manquement, nous pouvons suspendre ou supprimer la page ou le compte concerné, sans remboursement de la période en cours en cas de manquement grave.",
      ]},
      { title: "9. Disponibilité et responsabilité", paragraphs: [
        "Nous faisons notre possible pour que le service soit disponible en permanence, sans pouvoir le garantir. Des interruptions peuvent survenir pour maintenance ou en cas d'incident. Notre responsabilité est limitée aux dommages directs et, pour un abonné, au montant payé au cours des douze derniers mois.",
      ]},
      { title: "10. Données personnelles", paragraphs: [
        "liens.app ne revend aucune donnée et n'utilise aucun traceur publicitaire. Le traitement de vos données est décrit dans la politique de confidentialité.",
      ]},
      { title: "11. Modification des conditions", paragraphs: [
        "Nous pouvons faire évoluer ces conditions. Les abonnés sont prévenus par email au moins 30 jours avant toute modification qui les concerne, notamment une hausse de prix, et peuvent résilier avant son entrée en vigueur.",
      ]},
      { title: "12. Droit applicable et litiges", paragraphs: [
        "Les présentes conditions sont soumises au droit français. En cas de difficulté, contactez-nous d'abord : nous cherchons toujours une solution amiable. Si vous êtes consommateur, vous pouvez également recourir gratuitement à un médiateur de la consommation ou à la plateforme européenne de règlement en ligne des litiges.",
      ]},
    ];
    return { title: "Conditions générales d'utilisation et de vente", description: "Conditions générales de liens.app : compte, offre Premium, paiement, résiliation et remboursement.", updated: "Dernière mise à jour", sections, privacy: "Politique de confidentialité", refund: "Politique de remboursement", legal: "Mentions légales" };
  }

  const sections: Section[] = [
    { title: "1. Purpose", paragraphs: [
      `These terms of use and sale ("Terms") govern the use of liens.app, published by ${process.env.LEGAL_PUBLISHER_NAME ?? "the publisher"}, a service for creating a public page that gathers links and information (opening hours, address, social networks, media). By creating an account, you accept these Terms.`,
    ]},
    { title: "2. Account", paragraphs: [
      "You must provide a valid email address and keep your credentials confidential. You are responsible for your account's activity and for the content published on your page.",
      "You can delete your account at any time from the settings. Your data is then erased, as described in the privacy policy.",
    ]},
    { title: "3. Free plan and Premium plan", paragraphs: [
      "The free plan gives unlimited-time access to the core features: unlimited links, blocks, free themes and click statistics.",
      `The Premium plan is a paid subscription that unlocks additional features, described on the Premium page. It costs ${monthly} per month or ${yearly} per year, taxes included. The applicable price is the one displayed at the time of purchase.`,
    ]},
    { title: "4. Payment and invoicing", paragraphs: [
      "Our order process is conducted by our online reseller Paddle.com, which is the Merchant of Record for all our orders: it collects the payment, applies the VAT of the buyer's country of residence and issues the invoice. Its own purchase terms apply in addition to these Terms. liens.app never has access to your card details.",
    ]},
    { title: "5. Duration, renewal and cancellation", paragraphs: [
      "The subscription runs for the chosen period (one month or one year) and renews automatically for the same period unless cancelled.",
      "You can cancel at any time from your account, free of charge. Cancellation takes effect at the end of the current, already-paid period: you keep Premium access until then.",
    ]},
    { title: "6. Right of withdrawal and refunds", paragraphs: [
      `You can request a full refund within ${REFUND_DAYS} days of your first payment, whether you are an individual or a business, with no questions asked. Just ask ${contact ? `at ${contact}` : "via the contact address given in the legal notice"}. A yearly renewal can be refunded on the same terms within ${REFUND_DAYS} days of the renewal date.`,
      "Beyond that, started periods are not refunded, but you can cancel to avoid the next renewal. Details are in the refund policy.",
    ]},
    { title: "7. End of subscription", paragraphs: [
      "When the subscription ends, your account automatically returns to the free plan. Nothing is deleted: your page stays online, Premium features are simply disabled (the Premium theme is replaced by a free one, Premium blocks are hidden) and come back if you subscribe again.",
    ]},
    { title: "8. Prohibited content", paragraphs: [
      "You may not publish illegal, misleading or dangerous content, including phishing, malware, scams, incitement to hatred or violence, content infringing third-party rights, or child sexual abuse material.",
      "In case of breach, we may suspend or delete the page or account concerned, without refund of the current period for serious breaches.",
    ]},
    { title: "9. Availability and liability", paragraphs: [
      "We do our best to keep the service available at all times, without being able to guarantee it. Interruptions may occur for maintenance or incidents. Our liability is limited to direct damages and, for subscribers, to the amount paid over the last twelve months.",
    ]},
    { title: "10. Personal data", paragraphs: [
      "liens.app never sells data and uses no advertising trackers. How your data is processed is described in the privacy policy.",
    ]},
    { title: "11. Changes to these Terms", paragraphs: [
      "We may update these Terms. Subscribers are notified by email at least 30 days before any change affecting them, including a price increase, and may cancel before it takes effect.",
    ]},
    { title: "12. Governing law and disputes", paragraphs: [
      "These Terms are governed by French law. If there is a problem, please contact us first: we always look for an amicable solution. Consumers may also use a consumer mediator or the European Online Dispute Resolution platform free of charge.",
    ]},
  ];
  return { title: "Terms of use and sale", description: "liens.app terms: account, Premium plan, payment, cancellation and refunds.", updated: "Last updated", sections, privacy: "Privacy policy", refund: "Refund policy", legal: "Legal notice" };
}

async function getCopy() {
  const locale: "fr" | "en" = (await getLocale()) === "fr" ? "fr" : "en";
  const intlLocale = locale === "fr" ? "fr-FR" : "en-GB";
  return { locale, ...copy(locale, formatPrice(PRICING.monthly, intlLocale), formatPrice(PRICING.yearly, intlLocale)) };
}

export async function generateMetadata(): Promise<Metadata> {
  const c = await getCopy();
  return { title: c.title, description: c.description };
}

export default async function TermsPage() {
  // Self-hosted instances have no paid plan: these terms only apply to the SaaS.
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
          <Link href="/refund" className="underline">{c.refund}</Link>
          <Link href="/privacy" className="underline">{c.privacy}</Link>
          <Link href="/legal" className="underline">{c.legal}</Link>
        </p>
      </div>
      <SiteFooter />
    </main>
  );
}
