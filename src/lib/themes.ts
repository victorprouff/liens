export type ThemeId =
  | "default"
  | "dark"
  | "sunset"
  | "forest"
  | "ocean"
  | "minimal"
  | "chocolate"
  | "chocolatenoir"
  | "chocolatlait";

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
  },
};

export function getTheme(id: string): Theme {
  return THEMES[id as ThemeId] ?? THEMES.default;
}
