import { parseSocialsData } from "@/lib/socials";
import { parseAddressData } from "@/lib/address";
import { parseHoursData, parseClosures, upcomingClosures } from "@/lib/hours";
import { parseMenuData, menuPriceValue } from "@/lib/menu";
import { parseEventsData, upcomingEvents } from "@/lib/events";

const SCHEMA_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const TIME_RE = /^\d{2}:\d{2}$/;

interface ProfileInput {
  username: string;
  displayName: string | null;
  tagline: string | null;
  bio: string | null;
  avatarUrl: string | null;
  /** Exceptional closures are published only for Premium pages (they're only shown there). */
  isPremium?: boolean;
  links: { type: string; metadata: unknown; isExample?: boolean }[];
}

/**
 * schema.org data for a public profile page.
 *
 * A profile with an address or opening hours block is described as a
 * LocalBusiness (restaurants, shops, venues…), which lets search engines show
 * its hours and location in local results. Any other profile is a Person.
 */
export function buildProfileStructuredData(user: ProfileInput, profileUrl: string, appUrl: string) {
  // Example blocks created at sign-up hold placeholder data (fake address, default hours).
  const links = user.links.filter((l) => !l.isExample);

  const sameAs = links
    .filter((l) => l.type === "socials")
    .flatMap((l) => Object.values(parseSocialsData(l.metadata)))
    .filter((u): u is string => typeof u === "string" && /^https?:\/\//.test(u));

  const address = links
    .filter((l) => l.type === "address")
    .map((l) => parseAddressData(l.metadata))
    .find((a) => a.line1 || a.city);

  const hoursLink = links.find((l) => l.type === "hours");
  const openingHours = hoursLink
    ? parseHoursData(hoursLink.metadata).flatMap((day, i) =>
        day.closed
          ? []
          : day.slots
              .filter((s) => TIME_RE.test(s.open) && TIME_RE.test(s.close))
              .map((s) => ({
                "@type": "OpeningHoursSpecification",
                dayOfWeek: `https://schema.org/${SCHEMA_DAYS[i]}`,
                opens: s.open,
                closes: s.close,
              }))
      )
    : [];

  // Exceptional closures: "closed all day" is opens = closes = 00:00 for Google.
  const specialHours = hoursLink && user.isPremium
    ? upcomingClosures(parseClosures(hoursLink.metadata), new Date().toISOString().slice(0, 10), 365).map((c) => ({
        "@type": "OpeningHoursSpecification",
        opens: "00:00",
        closes: "00:00",
        validFrom: c.from,
        validThrough: c.to,
      }))
    : [];

  // Menu block (Premium, only shown on Premium pages): schema.org Menu.
  const menuLink = user.isPremium ? links.find((l) => l.type === "menu") : undefined;
  const menuSections = menuLink ? parseMenuData(menuLink.metadata).sections.filter((s) => s.items.length > 0) : [];
  const hasMenu = menuSections.length > 0
    ? {
        "@type": "Menu",
        hasMenuSection: menuSections.map((s) => ({
          "@type": "MenuSection",
          ...(s.title ? { name: s.title } : {}),
          hasMenuItem: s.items.map((i) => {
            const price = menuPriceValue(i.price);
            return {
              "@type": "MenuItem",
              name: i.name,
              ...(i.description ? { description: i.description } : {}),
              ...(i.photo ? { image: `${appUrl}${i.photo}` } : {}),
              ...(price ? { offers: { "@type": "Offer", price, priceCurrency: "EUR" } } : {}),
              ...(i.tags.includes("vegan") ? { suitableForDiet: "https://schema.org/VeganDiet" }
                : i.tags.includes("vegetarian") ? { suitableForDiet: "https://schema.org/VegetarianDiet" }
                : i.tags.includes("glutenFree") ? { suitableForDiet: "https://schema.org/GlutenFreeDiet" } : {}),
            };
          }),
        })),
      }
    : null;

  const isBusiness = !!address || openingHours.length > 0 || !!hasMenu;
  const description = user.tagline ?? (user.bio ? user.bio.slice(0, 300) : undefined);
  const image = user.avatarUrl
    ? user.avatarUrl.startsWith("http") ? user.avatarUrl : `${appUrl}${user.avatarUrl}`
    : undefined;

  const entity = {
    // hasMenu belongs to FoodEstablishment (a LocalBusiness).
    "@type": hasMenu ? "FoodEstablishment" : isBusiness ? "LocalBusiness" : "Person",
    name: user.displayName ?? user.username,
    ...(isBusiness ? {} : { alternateName: user.username }),
    url: profileUrl,
    ...(description ? { description } : {}),
    ...(image ? { image } : {}),
    ...(sameAs.length ? { sameAs } : {}),
    ...(address
      ? {
          address: {
            "@type": "PostalAddress",
            streetAddress: [address.line1, address.line2].filter(Boolean).join(", "),
            ...(address.postalCode ? { postalCode: address.postalCode } : {}),
            ...(address.city ? { addressLocality: address.city } : {}),
            ...(address.country ? { addressCountry: address.country } : {}),
          },
          ...(address.phone ? { telephone: address.phone } : {}),
        }
      : {}),
    ...(openingHours.length ? { openingHoursSpecification: openingHours } : {}),
    ...(specialHours.length ? { specialOpeningHoursSpecification: specialHours } : {}),
    ...(hasMenu ? { hasMenu } : {}),
  };

  // Events block (Premium): upcoming dates as schema.org Event, organised by the page owner.
  const eventsLink = user.isPremium ? links.find((l) => l.type === "events") : undefined;
  const events = eventsLink ? upcomingEvents(parseEventsData(eventsLink.metadata).events).slice(0, 20) : [];
  const organizer = { "@type": entity["@type"], name: entity.name, url: profileUrl };
  const eventData = events.map((e) => ({
    "@context": "https://schema.org",
    "@type": "Event",
    name: e.title,
    startDate: e.time ? `${e.date}T${e.time}` : e.date,
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: {
      "@type": "Place",
      name: e.place || entity.name,
      ...(address && !e.place ? { address: entity.address } : {}),
    },
    organizer,
    ...(e.url ? { url: e.url, offers: { "@type": "Offer", url: e.url, availability: e.soldOut ? "https://schema.org/SoldOut" : "https://schema.org/InStock" } } : {}),
  }));

  const page = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url: profileUrl,
    mainEntity: entity,
  };
  return eventData.length ? [page, ...eventData] : page;
}

/** Serialises JSON-LD for a <script> tag. "<" is escaped because profile fields are user input. */
export function toJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
