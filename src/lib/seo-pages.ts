/**
 * Landing pages for search engines, one per kind of professional
 * (/pour/<slug>) plus the Linktree comparison (/alternative-linktree).
 *
 * The content is in French only: the first target is French businesses, and
 * each page aims at the searches they actually type ("carte restaurant QR
 * code", "page de liens kiné"…). Every claim must stay true for liens.app:
 * no invented figures, reviews or customers.
 */

import { PRICING } from "@/lib/pricing";

export interface SeoFeature {
  title: string;
  desc: string;
  premium?: boolean;
}

export interface SeoFaq {
  q: string;
  a: string;
}

export interface SeoPage {
  /** Path of the page, without the leading slash. */
  path: string;
  /** Short label used in links between the pages and in the footer. */
  navLabel: string;
  metaTitle: string;
  metaDescription: string;
  h1: string;
  intro: string;
  /** Slug of the example page shown on the landing (/exemples/<slug>). */
  demo?: { slug: string; name: string; label: string };
  featuresTitle: string;
  features: SeoFeature[];
  stepsTitle: string;
  steps: string[];
  faq: SeoFaq[];
  ctaTitle: string;
  ctaText: string;
}

const PRICE = `${PRICING.monthly} € par mois ou ${PRICING.yearly} € par an`;

const commonFaq: SeoFaq[] = [
  {
    q: "Combien ça coûte ?",
    a: `La page, les liens illimités, les horaires, l'adresse, les réseaux sociaux, le QR code et les statistiques de clics sont gratuits, sans limite de durée. Premium (${PRICE}, TTC, sans engagement) ajoute la carte, l'agenda intégré, les fermetures exceptionnelles, le formulaire de contact, le nom de domaine personnalisé et retire la mention liens.app.`,
  },
  {
    q: "Puis-je obtenir une facture pour ma société ?",
    a: "Oui. Le paiement Premium passe par Paddle, qui émet une facture à chaque prélèvement. Vous pouvez y indiquer le nom de votre entreprise et votre numéro de TVA.",
  },
  {
    q: "J'ai déjà une page Linktree, je dois tout refaire ?",
    a: "Non. Depuis Paramètres, l'import Linktree récupère vos liens, titres de section et réseaux sociaux : il suffit de copier-coller le code source de votre page.",
  },
];

export const PRO_PAGES: SeoPage[] = [
  {
    path: "pour/restaurants",
    navLabel: "Restaurants",
    metaTitle: "Page de liens et carte en ligne pour restaurant, avec QR code",
    metaDescription:
      "Créez gratuitement la page de votre restaurant : carte avec prix, horaires, adresse, réservation et avis Google, sur un seul lien et un QR code à poser sur les tables.",
    h1: "La page de votre restaurant, avec la carte, les horaires et un QR code",
    intro:
      "Vos clients vous cherchent sur Instagram, Google Maps ou en passant devant la vitrine. Avec liens.app, ils trouvent au même endroit votre carte, vos horaires, votre adresse et le moyen de réserver. Un seul lien pour votre bio, un QR code pour les tables et la vitrine.",
    demo: { slug: "restaurant", name: "Restaurant", label: "Restaurant" },
    featuresTitle: "Tout ce qu'un restaurant doit montrer",
    features: [
      { title: "Carte en ligne", desc: "Entrées, plats, desserts avec prix, photos et mentions végétarien ou sans gluten. Vous la modifiez depuis votre téléphone, sans réimprimer.", premium: true },
      { title: "Horaires d'ouverture", desc: "Service du midi et du soir, créneaux après minuit, et l'indication « ouvert » ou « fermé » en temps réel dans le fuseau du restaurant." },
      { title: "Fermetures exceptionnelles", desc: "Congés et jours fériés annoncés à l'avance, la page affiche la fermeture le jour venu.", premium: true },
      { title: "Adresse et itinéraire", desc: "Un bouton qui ouvre l'itinéraire dans l'application de cartes du client." },
      { title: "Réservation", desc: "Un bouton vers votre outil de réservation. Avec Premium, l'agenda Calendly ou Cal.com s'affiche directement dans la page." },
      { title: "Avis Google", desc: "Un bouton « Laisser un avis » qui mène droit au formulaire Google, avec son QR code à imprimer." },
      { title: "QR code", desc: "Téléchargez le QR code de votre page pour les tables, la vitrine ou les flyers. Les scans apparaissent dans vos statistiques." },
      { title: "Visible sur Google", desc: "La page décrit votre établissement, vos horaires et votre carte aux moteurs de recherche (données structurées Restaurant et Menu)." },
    ],
    stepsTitle: "En ligne avant le prochain service",
    steps: [
      "Créez votre compte et choisissez l'adresse de votre page.",
      "Ajoutez vos horaires, votre adresse, votre carte et vos réseaux.",
      "Mettez le lien dans votre bio Instagram et Google Business, imprimez le QR code.",
    ],
    faq: [
      {
        q: "Mes clients doivent-ils installer une application ?",
        a: "Non. Le QR code ouvre une page web classique dans le navigateur du téléphone, sans application ni inscription.",
      },
      {
        q: "Puis-je changer la carte tous les jours ?",
        a: "Oui. Les modifications sont visibles dès l'enregistrement, et le QR code imprimé reste le même.",
      },
      ...commonFaq,
    ],
    ctaTitle: "Créez la page de votre restaurant",
    ctaText: "Gratuit, sans carte bancaire. La carte en ligne est incluse dans Premium.",
  },
  {
    path: "pour/artistes",
    navLabel: "Artistes et musiciens",
    metaTitle: "Page de liens pour artistes et musiciens : concerts, musique, vidéos",
    metaDescription:
      "Un lien dans la bio pour votre musique, vos dates de concert, vos clips et votre boutique. Lecteurs audio et vidéo intégrés, agenda des concerts, gratuit et sans publicité.",
    h1: "Un seul lien pour votre musique, vos concerts et vos clips",
    intro:
      "Spotify, Deezer, Bandcamp, YouTube, la billetterie, le merch : votre public ne devrait pas avoir à chercher. liens.app regroupe tout sur une page à votre image, à mettre dans votre bio Instagram ou TikTok.",
    demo: { slug: "artiste", name: "Artiste", label: "Artiste" },
    featuresTitle: "Pensé pour les artistes",
    features: [
      { title: "Musique et vidéo dans la page", desc: "Lecteurs Spotify, Deezer, Qobuz et vidéo intégrés, pour écouter sans quitter la page." },
      { title: "Dates de concert", desc: "Un agenda avec date, salle, ville et lien vers la billetterie. Les dates passées disparaissent toutes seules, et « complet » s'affiche quand il le faut.", premium: true },
      { title: "Liens programmés", desc: "Préparez le lien d'une sortie ou d'une prévente, il apparaît et disparaît aux dates choisies.", premium: true },
      { title: "Réseaux sociaux", desc: "Les icônes de tous vos réseaux, en une ligne." },
      { title: "Pourboire et boutique", desc: "Un bouton vers votre cagnotte, votre boutique ou votre page de soutien." },
      { title: "À votre image", desc: "Des thèmes gratuits, et avec Premium des thèmes exclusifs, une image de fond, des formes de boutons et des polices pour coller à votre univers." },
      { title: "Statistiques", desc: "Le nombre de clics sur chaque lien, pour savoir ce que votre public écoute vraiment." },
    ],
    stepsTitle: "Prêt en quelques minutes",
    steps: [
      "Créez votre compte et choisissez l'adresse de votre page.",
      "Ajoutez vos plateformes, vos clips et vos prochaines dates.",
      "Mettez le lien dans votre bio et sur vos affiches, avec le QR code.",
    ],
    faq: [
      {
        q: "Quelles plateformes puis-je ajouter ?",
        a: "Toutes : chaque lien est libre. Les vidéos et plusieurs plateformes audio s'affichent directement dans la page avec leur lecteur.",
      },
      ...commonFaq,
    ],
    ctaTitle: "Créez votre page d'artiste",
    ctaText: "Gratuit, sans publicité et sans carte bancaire.",
  },
  {
    path: "pour/sante",
    navLabel: "Praticiens de santé",
    metaTitle: "Page de liens pour kiné, ostéo et praticiens : rendez-vous, horaires, adresse",
    metaDescription:
      "Une page simple pour votre cabinet : prise de rendez-vous, horaires, adresse, accès et coordonnées, sur un seul lien. Gratuit, sans publicité, hébergé en France.",
    h1: "La page de votre cabinet : rendez-vous, horaires et accès",
    intro:
      "Kinésithérapeutes, ostéopathes, psychologues, sophrologues, sages-femmes : vos patients veulent savoir où vous trouver, quand vous êtes ouvert et comment prendre rendez-vous. liens.app réunit ces informations sur une page claire, sans publicité.",
    demo: { slug: "kine", name: "Cabinet", label: "Santé" },
    featuresTitle: "L'essentiel pour vos patients",
    features: [
      { title: "Prise de rendez-vous", desc: "Un bouton vers votre outil de prise de rendez-vous en ligne." },
      { title: "Agenda intégré", desc: "Avec Calendly ou Cal.com, vos patients réservent sans quitter votre page.", premium: true },
      { title: "Horaires", desc: "Vos horaires de consultation, avec « ouvert » ou « fermé » en temps réel. Avec Premium, les congés annoncés à l'avance." },
      { title: "Adresse et accès", desc: "Votre adresse et un bouton qui ouvre l'itinéraire dans l'application de cartes du patient." },
      { title: "Fiche contact", desc: "Un bouton qui enregistre vos coordonnées directement dans le téléphone du patient." },
      { title: "Sans publicité", desc: "Pas de publicité ni de revente de données de vos patients." },
    ],
    stepsTitle: "Trois étapes",
    steps: [
      "Créez votre compte et choisissez l'adresse de votre page.",
      "Ajoutez votre lien de rendez-vous, vos horaires et votre adresse.",
      "Partagez le lien sur votre fiche Google, vos mails et votre plaque, avec le QR code.",
    ],
    faq: [
      {
        q: "Puis-je garder mon outil de prise de rendez-vous ?",
        a: "Oui. liens.app ne remplace pas votre agenda : la page renvoie vers lui, ou affiche un agenda Calendly ou Cal.com avec Premium.",
      },
      ...commonFaq,
    ],
    ctaTitle: "Créez la page de votre cabinet",
    ctaText: "Gratuit, sans carte bancaire.",
  },
  {
    path: "pour/commerces",
    navLabel: "Commerces et artisans",
    metaTitle: "Page de liens pour commerçants et artisans : horaires, tarifs, QR code",
    metaDescription:
      "Fleuristes, boulangers, coiffeurs, artisans : une page avec vos horaires, vos tarifs, votre adresse, vos avis Google et un QR code pour la vitrine. Gratuit et sans publicité.",
    h1: "La vitrine en ligne de votre commerce, sur un seul lien",
    intro:
      "Horaires, tarifs, adresse, boutique en ligne, avis Google : liens.app met tout sur une page que vos clients ouvrent en scannant le QR code de votre vitrine ou depuis votre bio Instagram.",
    demo: { slug: "fleuriste", name: "Commerce", label: "Commerce" },
    featuresTitle: "Ce que vos clients cherchent",
    features: [
      { title: "Horaires d'ouverture", desc: "Avec l'indication « ouvert » ou « fermé » en temps réel." },
      { title: "Tarifs et prestations", desc: "Vos produits ou prestations par section, avec prix et photos.", premium: true },
      { title: "Annonces", desc: "Une promo, une nouveauté ou un événement en haut de page, programmé à l'avance.", premium: true },
      { title: "Avis Google", desc: "Un bouton et un QR code pour récolter des avis." },
      { title: "Paiement et acompte", desc: "Un bouton vers votre lien de paiement (SumUp, Lydia, PayPal, Stripe…), avec son QR code." },
      { title: "Formulaire de contact", desc: "Demandes de devis et questions reçues par e-mail.", premium: true },
      { title: "Votre nom de domaine", desc: "Affichez la page sur votre propre adresse, par exemple www.maboutique.fr.", premium: true },
    ],
    stepsTitle: "Trois étapes",
    steps: [
      "Créez votre compte et choisissez l'adresse de votre page.",
      "Ajoutez vos horaires, votre adresse, vos tarifs et vos réseaux.",
      "Collez le QR code en vitrine et mettez le lien sur votre fiche Google.",
    ],
    faq: [
      {
        q: "Je n'ai pas de site internet, est-ce suffisant ?",
        a: "Pour beaucoup de commerces, oui : horaires, adresse, tarifs, contact et réseaux suffisent à vos clients. Avec Premium, la page peut même s'afficher sur votre propre nom de domaine.",
      },
      ...commonFaq,
    ],
    ctaTitle: "Créez la page de votre commerce",
    ctaText: "Gratuit, sans carte bancaire.",
  },
];

export const LINKTREE_PAGE: SeoPage = {
  path: "alternative-linktree",
  navLabel: "Alternative à Linktree",
  metaTitle: "Alternative française et open source à Linktree",
  metaDescription:
    "liens.app est une alternative française et open source à Linktree : liens illimités gratuits, horaires, carte, rendez-vous et QR code pour les pros, sans publicité. Import de votre page Linktree.",
  h1: "Une alternative française et open source à Linktree",
  intro:
    "liens.app fait ce qu'on attend d'une page « lien en bio » : tous vos liens sur une page, à partager partout. Il est en plus conçu pour les professionnels (restaurants, commerces, artistes, praticiens), développé en France et entièrement open source.",
  featuresTitle: "Pourquoi choisir liens.app",
  features: [
    { title: "Liens illimités gratuits", desc: "Pas de limite sur le nombre de liens, de sections ou de réseaux sociaux, et les statistiques de clics sont incluses." },
    { title: "Blocs pour les pros", desc: "Horaires avec « ouvert maintenant », adresse, rendez-vous, avis Google, paiement, fiche contact, et en Premium la carte, l'agenda et les concerts." },
    { title: "En français", desc: "Une interface pensée en français, également disponible en anglais, espagnol, allemand et italien." },
    { title: "Open source", desc: "Le code est public sous licence AGPL. Vous pouvez le lire, et même héberger votre propre instance." },
    { title: "Sans publicité", desc: "Pas de publicité, pas de revente de données. Le projet est financé par l'offre Premium." },
    { title: `Premium à ${PRICING.monthly} € par mois`, desc: `Ou ${PRICING.yearly} € par an, TTC, sans engagement, avec facture pour votre entreprise.` },
    { title: "Import Linktree", desc: "Récupérez vos liens, sections et réseaux depuis votre page Linktree, par simple copier-coller." },
  ],
  stepsTitle: "Passer de Linktree à liens.app",
  steps: [
    "Créez votre compte liens.app.",
    "Dans Paramètres, collez le code source de votre page Linktree : vos liens sont importés.",
    "Remplacez le lien de votre bio par celui de liens.app.",
  ],
  faq: [
    {
      q: "Mes statistiques Linktree sont-elles reprises ?",
      a: "Non, seuls les liens, les titres de section et les réseaux sociaux sont importés. Les statistiques repartent de zéro sur liens.app.",
    },
    {
      q: "Puis-je auto-héberger liens.app ?",
      a: "Oui. Le code est publié sous licence AGPL, avec un Dockerfile prêt à l'emploi. Une instance auto-hébergée a accès à toutes les fonctionnalités.",
    },
    ...commonFaq.filter((f) => !f.q.startsWith("J'ai déjà une page Linktree")),
  ],
  ctaTitle: "Essayez liens.app",
  ctaText: "Gratuit, sans carte bancaire. Importez votre page Linktree en quelques secondes.",
};

export const SEO_PAGES: SeoPage[] = [...PRO_PAGES, LINKTREE_PAGE];

export function getProPage(slug: string): SeoPage | null {
  return PRO_PAGES.find((p) => p.path === `pour/${slug}`) ?? null;
}
