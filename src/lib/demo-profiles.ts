/**
 * Example pages shown on the landing page (/exemples/<slug>).
 *
 * They are rendered by the real ProfilePage from static data, so they never
 * depend on the database and always show the blocks as they look today. Dates
 * (concerts, closures) are computed from the current day so they stay upcoming.
 */

import { parseClosures } from "@/lib/hours";
import { parseBookingData } from "@/lib/booking";
import type { PageStyle } from "@/lib/page-style";

export interface DemoLink {
  id: string;
  type: string;
  title: string;
  url: string | null;
  showPreview: boolean;
  iconUrl: string | null;
  metadata?: unknown;
}

export interface DemoProfile {
  slug: string;
  /** Key of the landing label (home.usecases.labels.<key>). */
  label: "restaurant" | "artist" | "health" | "shop";
  displayName: string;
  tagline: string;
  bio: string;
  avatarUrl: string;
  avatarSize: number;
  theme: string;
  pageStyle: PageStyle;
  links: DemoLink[];
}

export const DEMO_SLUGS = ["restaurant", "artiste", "kine", "fleuriste"] as const;

/** YYYY-MM-DD, `days` from today (UTC is enough for example data). */
function inDays(days: number, now = new Date()): string {
  const d = new Date(now);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const slots = (...pairs: [string, string][]) => pairs.map(([open, close]) => ({ open, close }));
const closed = { closed: true, slots: slots(["09:00", "18:00"]) };

function link(id: string, type: string, title: string, url: string | null, metadata?: unknown): DemoLink {
  return { id, type, title, url, showPreview: false, iconUrl: null, metadata };
}

function buildProfiles(now: Date): Record<(typeof DEMO_SLUGS)[number], DemoProfile> {
  const d = (days: number) => inDays(days, now);
  return {
    restaurant: {
      slug: "restaurant",
      label: "restaurant",
      displayName: "La Belle Assiette",
      tagline: "Bistrot de saison · Paris 11e",
      bio: "Cuisine du marché, vins nature et terrasse au soleil.\n\n**Menu du midi à 19 €** du mardi au vendredi.",
      avatarUrl: "/images/exemples/restaurant.svg",
      avatarSize: 112,
      theme: "sunset",
      pageStyle: { buttonShape: "pill", buttonShadow: "soft", fontFamily: "serif" },
      links: [
        link("r-announce", "announcement", "", null, { message: "🍂 Nouvelle carte d'automne : venez goûter notre pithiviers de canard !", tone: "theme" }),
        link("r-booking", "booking", "Réserver une table", "https://www.thefork.fr/", { display: "button" }),
        link("r-menu", "menu", "Notre carte", null, {
          note: "Prix nets, service compris. Pain et café de torréfacteurs parisiens.",
          sections: [
            { title: "Entrées", items: [
              { name: "Velouté de potimarron", description: "Noisettes torréfiées, crème crue", price: "8", photo: "/images/exemples/plats/veloute.svg", tags: ["vegetarian", "glutenFree"] },
              { name: "Œuf parfait", description: "Champignons des bois, émulsion au lard", price: "11", tags: [] },
              { name: "Terrine de campagne maison", description: "Pickles d'oignons rouges", price: "9", tags: ["homemade"] },
            ] },
            { title: "Plats", items: [
              { name: "Pithiviers de canard", description: "Jus corsé, purée de céleri", price: "24", photo: "/images/exemples/plats/pithiviers.svg", tags: ["homemade"] },
              { name: "Dos de cabillaud", description: "Beurre blanc, poireaux fondants", price: "22", tags: ["glutenFree"] },
              { name: "Risotto d'épeautre", description: "Courge rôtie, sauge, parmesan", price: "18", tags: ["vegetarian"] },
            ] },
            { title: "Desserts", items: [
              { name: "Tarte fine aux pommes", description: "Glace caramel beurre salé", price: "9", tags: ["homemade"] },
              { name: "Mousse au chocolat noir", description: "Fleur de sel, huile d'olive", price: "8", photo: "/images/exemples/plats/mousse.svg", tags: ["vegan"] },
            ] },
          ],
        }),
        link("r-hours", "hours", "Nos horaires", null, {
          timezone: "Europe/Paris",
          hours: [
            { day: "Lun", ...closed },
            { day: "Mar", closed: false, slots: slots(["12:00", "14:30"], ["19:00", "22:30"]) },
            { day: "Mer", closed: false, slots: slots(["12:00", "14:30"], ["19:00", "22:30"]) },
            { day: "Jeu", closed: false, slots: slots(["12:00", "14:30"], ["19:00", "22:30"]) },
            { day: "Ven", closed: false, slots: slots(["12:00", "14:30"], ["19:00", "23:00"]) },
            { day: "Sam", closed: false, slots: slots(["12:00", "15:00"], ["19:00", "23:00"]) },
            { day: "Dim", ...closed },
          ],
          closures: [{ from: d(18), to: d(21), label: "Congés de l'équipe" }],
        }),
        link("r-address", "address", "Nous trouver", null, {
          address: { line1: "15 rue de la Roquette", line2: "", postalCode: "75011", city: "Paris", country: "France", phone: "01 23 45 67 89" },
        }),
        link("r-review", "review", "Laissez-nous un avis Google", "https://www.google.com/maps"),
        link("r-sep", "separator", "Restons en contact", null, { columns: 2 }),
        link("r-insta", "link", "Instagram", "https://www.instagram.com/"),
        link("r-contact", "contact", "Enregistrer le contact", null, {
          contact: { name: "", organization: "La Belle Assiette", jobTitle: "", phone: "01 23 45 67 89", email: "bonjour@labelleassiette.example", website: "" },
        }),
        link("r-socials", "socials", "", null, { socials: { instagram: "https://www.instagram.com/", facebook: "https://www.facebook.com/" } }),
      ],
    },

    artiste: {
      slug: "artiste",
      label: "artist",
      displayName: "Sofia Moreau",
      tagline: "Autrice-compositrice · Folk électro",
      bio: "Entre folk et électro, je compose des paysages sonores depuis Lyon. Mon nouvel EP **« Éclipse »** est disponible partout.",
      avatarUrl: "/images/exemples/sofia_moreau_avatar.svg",
      avatarSize: 112,
      theme: "nuit",
      pageStyle: { buttonShape: "pill", buttonShadow: "none", fontFamily: "modern" },
      links: [
        link("a-sep-listen", "separator", "Écouter « Éclipse »", null, { columns: 3 }),
        link("a-spotify", "link", "Spotify", "https://open.spotify.com/"),
        link("a-deezer", "link", "Deezer", "https://www.deezer.com/"),
        link("a-apple", "link", "Apple Music", "https://music.apple.com/"),
        link("a-sep", "separator", "", null),
        link("a-clip", "link", "Le clip « Éclipse »", "https://www.youtube.com/"),
        link("a-events", "events", "Prochains concerts", null, {
          events: [
            { date: d(9), time: "20:30", title: "Release party « Éclipse »", place: "Le Marché Gare, Lyon", url: "https://www.example.com/", soldOut: true },
            { date: d(23), time: "21:00", title: "Tournée « Éclipse »", place: "La Maroquinerie, Paris", url: "https://www.example.com/", soldOut: false },
            { date: d(37), time: "20:00", title: "Tournée « Éclipse »", place: "Le Rocher de Palmer, Bordeaux", url: "https://www.example.com/", soldOut: false },
            { date: d(52), time: "19:30", title: "Festival Hiver Électrique", place: "Grenoble", url: "https://www.example.com/", soldOut: false },
          ],
        }),
        link("a-tip", "payment", "Soutenir mon travail", "https://ko-fi.com/"),
        link("a-form", "form", "Booking & presse", null, { intro: "Programmateurs, festivals, médias : écrivez-moi, je réponds sous 48 h.", askPhone: false, notify: true }),
        link("a-socials", "socials", "", null, { socials: { instagram: "https://www.instagram.com/", youtube: "https://www.youtube.com/", tiktok: "https://www.tiktok.com/" } }),
      ],
    },

    kine: {
      slug: "kine",
      label: "health",
      displayName: "Claire Martin",
      tagline: "Masseur-kinésithérapeute · Nantes",
      bio: "Rééducation du sport, post-opératoire et périnéale.\n\nConventionnée secteur 1, carte Vitale acceptée.",
      avatarUrl: "/images/exemples/cabinet_kine.svg",
      avatarSize: 112,
      theme: "ocean",
      pageStyle: { buttonShape: "rounded", buttonShadow: "soft", fontFamily: "rounded" },
      links: [
        link("k-booking", "booking", "Prendre rendez-vous", "https://www.doctolib.fr/", { display: "button" }),
        link("k-sep", "separator", "", null, { columns: 2 }),
        link("k-call", "link", "Appeler le cabinet", "tel:+33123456789"),
        link("k-contact", "contact", "Enregistrer le contact", null, {
          contact: { name: "Claire Martin", organization: "Cabinet de kinésithérapie", jobTitle: "Masseur-kinésithérapeute", phone: "02 12 34 56 78", email: "", website: "" },
        }),
        link("k-sep2", "separator", "", null),
        link("k-text", "text", "", null, {
          content: "**Infos pratiques**\n\n- Séances de 30 minutes\n- Pensez à votre ordonnance et à une serviette\n- Cabinet de plain-pied, accessible en fauteuil",
        }),
        link("k-hours", "hours", "Horaires du cabinet", null, {
          timezone: "Europe/Paris",
          hours: [
            { day: "Lun", closed: false, slots: slots(["08:00", "12:30"], ["14:00", "19:30"]) },
            { day: "Mar", closed: false, slots: slots(["08:00", "12:30"], ["14:00", "19:30"]) },
            { day: "Mer", closed: false, slots: slots(["08:00", "12:30"]) },
            { day: "Jeu", closed: false, slots: slots(["08:00", "12:30"], ["14:00", "19:30"]) },
            { day: "Ven", closed: false, slots: slots(["08:00", "12:30"], ["14:00", "18:00"]) },
            { day: "Sam", closed: false, slots: slots(["09:00", "12:00"]) },
            { day: "Dim", ...closed },
          ],
          closures: [{ from: d(11), to: d(11), label: "Formation" }],
        }),
        link("k-address", "address", "Le cabinet", null, {
          address: { line1: "8 rue Paul Bellamy", line2: "Rez-de-chaussée", postalCode: "44000", city: "Nantes", country: "France", phone: "02 12 34 56 78" },
        }),
        link("k-video", "link", "Mes exercices en vidéo", "https://www.youtube.com/", { description: "Échauffements et étirements à refaire chez vous" }),
      ],
    },

    fleuriste: {
      slug: "fleuriste",
      label: "shop",
      displayName: "Atelier Pivoine",
      tagline: "Fleuriste artisan · Bordeaux",
      bio: "Fleurs de saison, cultivées en France autant que possible. Bouquets, mariages et abonnements pour les pros.",
      avatarUrl: "/images/exemples/atelier_pivoine.svg",
      avatarSize: 112,
      theme: "rose",
      pageStyle: { buttonShape: "pill", buttonShadow: "soft", fontFamily: "elegant" },
      links: [
        link("f-announce", "announcement", "", null, { message: "🚲 Livraison offerte dès 40 € dans tout Bordeaux centre.", tone: "theme" }),
        link("f-sep", "separator", "Commander", null, { columns: 2 }),
        link("f-whatsapp", "link", "Sur WhatsApp", "https://wa.me/"),
        link("f-insta", "link", "Sur Instagram", "https://www.instagram.com/"),
        link("f-menu", "menu", "Nos bouquets", null, {
          note: "Chaque bouquet est unique et suit les arrivages du jour.",
          sections: [
            { title: "Bouquets", items: [
              { name: "Le Petit Bonheur", description: "Bouquet rond de saison", price: "35", tags: [] },
              { name: "Le Champêtre", description: "Fleurs des champs et feuillages", price: "50", tags: [] },
              { name: "L'Extravagant", description: "Grand format, pour les grandes occasions", price: "85", tags: [] },
            ] },
            { title: "Abonnements", items: [
              { name: "Bouquet de la semaine", description: "Livré chaque vendredi", price: "29 €/sem.", tags: [] },
              { name: "Accueil pro", description: "Composition pour restaurant, hôtel, bureau", price: "Sur devis", tags: [] },
            ] },
          ],
        }),
        link("f-hours", "hours", "Horaires de la boutique", null, {
          timezone: "Europe/Paris",
          hours: [
            { day: "Lun", ...closed },
            { day: "Mar", closed: false, slots: slots(["09:30", "19:00"]) },
            { day: "Mer", closed: false, slots: slots(["09:30", "19:00"]) },
            { day: "Jeu", closed: false, slots: slots(["09:30", "19:00"]) },
            { day: "Ven", closed: false, slots: slots(["09:30", "19:30"]) },
            { day: "Sam", closed: false, slots: slots(["09:00", "19:30"]) },
            { day: "Dim", closed: false, slots: slots(["09:00", "13:00"]) },
          ],
        }),
        link("f-form", "form", "Un mariage, un événement ?", null, { intro: "Décrivez-nous votre projet, nous vous envoyons un devis sous 48 h.", askPhone: true, notify: true }),
        link("f-address", "address", "La boutique", null, {
          address: { line1: "24 rue Notre-Dame", line2: "", postalCode: "33000", city: "Bordeaux", country: "France", phone: "05 12 34 56 78" },
        }),
        link("f-review", "review", "Votre avis compte", "https://www.google.com/maps"),
        link("f-socials", "socials", "", null, { socials: { instagram: "https://www.instagram.com/", pinterest: "https://www.pinterest.com/", facebook: "https://www.facebook.com/" } }),
      ],
    },
  };
}

export function getDemoProfile(slug: string, now = new Date()): DemoProfile | null {
  const profiles = buildProfiles(now);
  return (profiles as Record<string, DemoProfile>)[slug] ?? null;
}

export function getDemoProfiles(now = new Date()): DemoProfile[] {
  const profiles = buildProfiles(now);
  return DEMO_SLUGS.map((s) => profiles[s]);
}

/** Blocks (or block options) that need Premium: marked with a star on the examples. */
export function isPremiumBlock(link: { type: string; metadata?: unknown }): boolean {
  switch (link.type) {
    case "media":
    case "announcement":
    case "menu":
    case "form":
    case "events":
      return true;
    case "hours":
      return parseClosures(link.metadata).length > 0;
    case "booking":
      return parseBookingData(link.metadata).display === "embed";
    default:
      return false;
  }
}
