/**
 * Button shape, button shadow and font of a public page (Premium).
 * Applied as data attributes on the page's <main>, styled in globals.css
 * (.lb-btn elements), so no block has to know about them.
 */

export const BUTTON_SHAPES = ["rounded", "pill", "square"] as const;
export const BUTTON_SHADOWS = ["none", "soft", "hard"] as const;
export const PAGE_FONTS = ["default", "modern", "rounded", "serif", "elegant", "mono"] as const;

export type ButtonShape = (typeof BUTTON_SHAPES)[number];
export type ButtonShadow = (typeof BUTTON_SHADOWS)[number];
export type PageFont = (typeof PAGE_FONTS)[number];

export interface PageStyle {
  buttonShape: ButtonShape;
  buttonShadow: ButtonShadow;
  fontFamily: PageFont;
}

export const DEFAULT_PAGE_STYLE: PageStyle = { buttonShape: "rounded", buttonShadow: "none", fontFamily: "default" };

const pick = <T extends string>(list: readonly T[], v: unknown, fallback: T): T => (list.includes(v as T) ? (v as T) : fallback);

export function parsePageStyle(user: { buttonShape?: unknown; buttonShadow?: unknown; fontFamily?: unknown }): PageStyle {
  return {
    buttonShape: pick(BUTTON_SHAPES, user.buttonShape, "rounded"),
    buttonShadow: pick(BUTTON_SHADOWS, user.buttonShadow, "none"),
    fontFamily: pick(PAGE_FONTS, user.fontFamily, "default"),
  };
}

export function isDefaultPageStyle(s: Partial<PageStyle>): boolean {
  return (!s.buttonShape || s.buttonShape === "rounded") && (!s.buttonShadow || s.buttonShadow === "none") && (!s.fontFamily || s.fontFamily === "default");
}
