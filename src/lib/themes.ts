export type ThemeId =
  | "default"
  | "dark"
  | "sunset"
  | "forest"
  | "ocean"
  | "minimal"
  | "chocolate"
  | "chocolatenoir"
  | "chocolatlait"
  | "nuit"
  | "rose"
  | "aurora"
  | "sable"
  | "ecarlate"
  | "custom";

export interface CustomThemeData {
  bgColor?: string | null;
  bgImage?: string | null;
  textColor?: string | null;
  buttonColor?: string | null;
  buttonTextColor?: string | null;
  css?: string | null;
}

/**
 * The custom CSS goes inside a <style> tag of the public page. "<" is never
 * needed in CSS outside of strings, and "</style>" would close the tag and
 * let the rest run as HTML (scripts included): it is written as the CSS
 * escape "\\3c " instead, which CSS reads as the same character.
 */
export function sanitizeCustomCss(css: string | null | undefined): string {
  return (css ?? "").trim().replace(/</g, "\\3c ");
}

export function buildCustomThemeCSS(data: CustomThemeData): string {
  return sanitizeCustomCss(data.css);
}

export function buildCustomThemeVars(data: CustomThemeData): Record<string, string> {
  const bgColor = data.bgColor || "#ffffff";
  return {
    "--cc-text": data.textColor || (data.bgImage ? "#ffffff" : "#111111"),
    "--cc-btn": data.buttonColor || "#111111",
    "--cc-btn-text": data.buttonTextColor || "#ffffff",
    "--cc-bg": bgColor,
    "--cc-card-bg": `color-mix(in srgb, ${bgColor} 82%, transparent)`,
    "--cc-card-border": `color-mix(in srgb, ${bgColor} 55%, transparent)`,
    backgroundColor: bgColor,
    ...(data.bgImage ? {
      "--cc-text-shadow": "0 1px 4px rgba(0,0,0,0.65), 0 0 16px rgba(0,0,0,0.3)",
      backgroundImage: `url('${data.bgImage.replace(/'/g, "\\'")}')`,
      backgroundSize: "cover",
      backgroundPosition: "center",
    } : {}),
  };
}

export interface Theme {
  id: ThemeId;
  name: string;
  bg: string;
  card: string;
  text: string;
  subtext: string;
  button: string;
  buttonText: string;
  buttonHover: string;
  /** "Featured" link button: the theme's colours inverted (see lib/featured-link.ts). */
  featured: string;
  premium?: boolean;
}

export const THEMES: Record<ThemeId, Theme> = {
  default: {
    id: "default",
    name: "Default",
    bg: "bg-gray-50",
    card: "bg-white border border-gray-200",
    text: "text-gray-900",
    subtext: "text-gray-500",
    button: "bg-white border border-gray-300 hover:border-gray-400",
    buttonText: "text-gray-800",
    buttonHover: "hover:bg-gray-50",
    featured: "bg-gray-900 border border-gray-900 text-white hover:bg-gray-800",
  },
  dark: {
    id: "dark",
    name: "Dark",
    bg: "bg-gradient-to-br from-gray-950 to-slate-900",
    card: "bg-white/5 backdrop-blur border border-white/10",
    text: "text-white",
    subtext: "text-gray-400",
    button: "bg-white/10 border border-white/20 hover:border-white/40",
    buttonText: "text-gray-100",
    buttonHover: "hover:bg-white/20",
    featured: "bg-white border border-white text-gray-900 hover:bg-gray-200",
  },
  sunset: {
    id: "sunset",
    name: "Sunset",
    bg: "bg-gradient-to-br from-orange-100 to-pink-100",
    card: "bg-white/80 backdrop-blur border border-orange-200",
    text: "text-orange-950",
    subtext: "text-orange-700",
    button: "bg-white/70 border border-orange-200 hover:border-orange-400",
    buttonText: "text-orange-900",
    buttonHover: "hover:bg-orange-50",
    featured: "bg-orange-900 border border-orange-900 text-orange-50 hover:bg-orange-800",
  },
  forest: {
    id: "forest",
    name: "Forest",
    bg: "bg-gradient-to-br from-green-50 to-emerald-100",
    card: "bg-white/80 backdrop-blur border border-emerald-200",
    text: "text-emerald-950",
    subtext: "text-emerald-700",
    button: "bg-white/70 border border-emerald-200 hover:border-emerald-400",
    buttonText: "text-emerald-900",
    buttonHover: "hover:bg-emerald-50",
    featured: "bg-emerald-900 border border-emerald-900 text-emerald-50 hover:bg-emerald-800",
  },
  ocean: {
    id: "ocean",
    name: "Ocean",
    bg: "bg-gradient-to-br from-sky-50 to-cyan-100",
    card: "bg-white/80 backdrop-blur border border-sky-200",
    text: "text-sky-950",
    subtext: "text-sky-700",
    button: "bg-white/70 border border-sky-200 hover:border-sky-400",
    buttonText: "text-sky-900",
    buttonHover: "hover:bg-sky-50",
    featured: "bg-sky-900 border border-sky-900 text-sky-50 hover:bg-sky-800",
  },
  chocolate: {
    id: "chocolate",
    name: "Chocolat",
    bg: "bg-gradient-to-br from-stone-900 to-amber-950",
    card: "bg-white/10 backdrop-blur border border-amber-800/40",
    text: "text-amber-50",
    subtext: "text-amber-300",
    button: "bg-white/10 border border-amber-800/40 hover:border-amber-500",
    buttonText: "text-amber-100",
    buttonHover: "hover:bg-white/15",
    featured: "bg-amber-100 border border-amber-100 text-stone-900 hover:bg-amber-50",
  },
  chocolatenoir: {
    id: "chocolatenoir",
    name: "Chocolat Noir",
    bg: "bg-gradient-to-br from-stone-950 to-neutral-900",
    card: "bg-amber-950/20 backdrop-blur border border-amber-900/20",
    text: "text-stone-50",
    subtext: "text-amber-200",
    button: "bg-amber-950/30 border border-amber-900/30 hover:border-amber-700",
    buttonText: "text-stone-100",
    buttonHover: "hover:bg-amber-950/40",
    featured: "bg-amber-200 border border-amber-200 text-stone-950 hover:bg-amber-100",
  },
  chocolatlait: {
    id: "chocolatlait",
    name: "Chocolat au Lait",
    bg: "bg-gradient-to-br from-amber-50 to-stone-100",
    card: "bg-white/80 backdrop-blur border border-amber-200",
    text: "text-stone-800",
    subtext: "text-amber-700",
    button: "bg-white/70 border border-amber-200 hover:border-amber-400",
    buttonText: "text-stone-700",
    buttonHover: "hover:bg-amber-50",
    featured: "bg-stone-800 border border-stone-800 text-amber-50 hover:bg-stone-700",
  },
  minimal: {
    id: "minimal",
    name: "Minimal",
    bg: "bg-zinc-100",
    card: "bg-white border border-zinc-200",
    text: "text-zinc-900",
    subtext: "text-zinc-500",
    button: "bg-white border-2 border-zinc-900 hover:bg-zinc-900",
    buttonText: "text-zinc-900 hover:text-white",
    buttonHover: "",
    featured: "bg-zinc-900 border-2 border-zinc-900 text-white hover:bg-zinc-700",
  },

  // ── Premium themes ────────────────────────────────────────────────────
  nuit: {
    id: "nuit",
    name: "Nuit",
    premium: true,
    bg: "bg-gradient-to-br from-violet-950 to-indigo-950",
    card: "bg-white/5 backdrop-blur border border-violet-800/30",
    text: "text-violet-50",
    subtext: "text-violet-300",
    button: "bg-white/10 border border-violet-700/40 hover:border-violet-400",
    buttonText: "text-violet-100",
    buttonHover: "hover:bg-violet-900/30",
    featured: "bg-violet-100 border border-violet-100 text-violet-950 hover:bg-white",
  },
  rose: {
    id: "rose",
    name: "Rose",
    premium: true,
    bg: "bg-gradient-to-br from-rose-50 to-pink-100",
    card: "bg-white/80 backdrop-blur border border-rose-200",
    text: "text-rose-950",
    subtext: "text-rose-600",
    button: "bg-white/70 border border-rose-200 hover:border-rose-400",
    buttonText: "text-rose-900",
    buttonHover: "hover:bg-rose-50",
    featured: "bg-rose-900 border border-rose-900 text-rose-50 hover:bg-rose-800",
  },
  aurora: {
    id: "aurora",
    name: "Aurora",
    premium: true,
    bg: "bg-gradient-to-br from-teal-900 via-emerald-900 to-purple-950",
    card: "bg-white/5 backdrop-blur border border-teal-600/20",
    text: "text-teal-50",
    subtext: "text-teal-300",
    button: "bg-white/10 border border-teal-600/30 hover:border-teal-400",
    buttonText: "text-teal-100",
    buttonHover: "hover:bg-teal-900/30",
    featured: "bg-teal-100 border border-teal-100 text-teal-950 hover:bg-white",
  },
  sable: {
    id: "sable",
    name: "Sable",
    premium: true,
    bg: "bg-gradient-to-br from-amber-100 to-yellow-50",
    card: "bg-white/80 backdrop-blur border border-amber-200",
    text: "text-amber-950",
    subtext: "text-amber-700",
    button: "bg-white/70 border border-amber-300 hover:border-amber-500",
    buttonText: "text-amber-900",
    buttonHover: "hover:bg-amber-50",
    featured: "bg-amber-900 border border-amber-900 text-amber-50 hover:bg-amber-800",
  },
  ecarlate: {
    id: "ecarlate",
    name: "Écarlate",
    premium: true,
    bg: "bg-gradient-to-br from-red-950 to-rose-900",
    card: "bg-white/5 backdrop-blur border border-red-800/30",
    text: "text-red-50",
    subtext: "text-red-300",
    button: "bg-white/10 border border-red-700/40 hover:border-red-400",
    buttonText: "text-red-100",
    buttonHover: "hover:bg-red-900/30",
    featured: "bg-red-100 border border-red-100 text-red-950 hover:bg-white",
  },
  custom: {
    id: "custom",
    name: "Personnalisé",
    premium: true,
    bg: "",
    card: "cc-card",
    text: "cc-text",
    subtext: "cc-sub",
    button: "cc-btn",
    buttonText: "cc-btn-text",
    buttonHover: "",
    featured: "cc-featured",
  },
};

export const PREMIUM_THEME_IDS = new Set(
  Object.values(THEMES)
    .filter((t) => t.premium)
    .map((t) => t.id)
);

export function getTheme(id: string): Theme {
  return THEMES[id as ThemeId] ?? THEMES.default;
}
