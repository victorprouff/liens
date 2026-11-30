/**
 * "Menu" block (Premium): a menu or price list in sections, readable on a
 * phone (restaurants, bars, bakeries, hairdressers, tattoo artists…).
 * Stored in Link.metadata and sanitised on every read.
 */

export const MENU_TAGS = ["vegetarian", "vegan", "glutenFree", "spicy", "homemade"] as const;
export type MenuTag = (typeof MENU_TAGS)[number];

export interface MenuItem {
  name: string;
  description: string;
  /** Free text ("12", "12,50 €", "6 / 11"), shown as typed. */
  price: string;
  tags: MenuTag[];
  /** Optional photo, uploaded via /api/upload/menu-photo ("" when none). */
  photo: string;
}

export interface MenuSection {
  title: string;
  items: MenuItem[];
}

export interface MenuData {
  sections: MenuSection[];
  /** Footer note: allergens, "prix nets", "fait maison"… */
  note: string;
}

export const MENU_LIMITS = { sections: 20, itemsPerSection: 60, name: 100, description: 300, price: 30, sectionTitle: 80, note: 300 } as const;

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Only photos stored by our own upload route (or the landing's example images) are accepted. */
export const MENU_PHOTO_RE = /^(\/api\/file\/menu\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\.webp|\/images\/exemples\/plats\/[a-z0-9_-]+\.svg)$/;
const photo = (v: unknown) => (typeof v === "string" && MENU_PHOTO_RE.test(v) ? v : "");

/** Photo file names referenced by a menu (used to delete the orphans). */
export function menuPhotoFiles(data: MenuData): Set<string> {
  return new Set(data.sections.flatMap((s) => s.items.map((i) => i.photo.split("/").pop() ?? "").filter(Boolean)));
}

export function parseMenuData(metadata: unknown): MenuData {
  const m = metadata as { sections?: unknown; note?: unknown } | null;
  const sections = Array.isArray(m?.sections) ? m.sections : [];
  return {
    note: str(m?.note, MENU_LIMITS.note),
    sections: sections.slice(0, MENU_LIMITS.sections).map((s) => {
      const sec = s as { title?: unknown; items?: unknown } | null;
      const items = Array.isArray(sec?.items) ? sec.items : [];
      return {
        title: str(sec?.title, MENU_LIMITS.sectionTitle),
        items: items
          .slice(0, MENU_LIMITS.itemsPerSection)
          .map((i) => {
            const it = i as { name?: unknown; description?: unknown; price?: unknown; tags?: unknown; photo?: unknown } | null;
            const tags = Array.isArray(it?.tags) ? it.tags.filter((t): t is MenuTag => MENU_TAGS.includes(t as MenuTag)) : [];
            return {
              name: str(it?.name, MENU_LIMITS.name),
              description: str(it?.description, MENU_LIMITS.description),
              price: str(it?.price, MENU_LIMITS.price),
              tags: [...new Set(tags)],
              photo: photo(it?.photo),
            };
          })
          .filter((it) => it.name),
      };
    }).filter((s) => s.title || s.items.length > 0),
  };
}

/** A price typed as a bare number gets the euro sign ("12,50" → "12,50 €"). */
export function formatMenuPrice(price: string): string {
  return /^\d+([.,]\d{1,2})?$/.test(price) ? `${price} €` : price;
}

/** Numeric value of a price for schema.org ("12,50 €" → "12.50"), or null. */
export function menuPriceValue(price: string): string | null {
  const m = price.match(/\d+(?:[.,]\d{1,2})?/);
  return m ? m[0].replace(",", ".") : null;
}

export const MENU_TAG_EMOJI: Record<MenuTag, string> = {
  vegetarian: "🌱",
  vegan: "🌿",
  glutenFree: "🌾",
  spicy: "🌶️",
  homemade: "🏠",
};

/** Book-open icon (stroke). */
export const MENU_ICON_PATH = "M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z";

/** Camera icon (stroke), marks the lines that have a photo. */
export const MENU_PHOTO_ICON_PATH = "M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z";

export const DEFAULT_MENU: MenuData = { sections: [{ title: "", items: [] }], note: "" };
