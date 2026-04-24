export type ThemeId =
  | "default"
  | "dark"
  | "sunset"
  | "forest"
  | "ocean"
  | "minimal";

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
    bg: "bg-gray-950",
    card: "bg-gray-900 border border-gray-800",
    text: "text-gray-50",
    subtext: "text-gray-400",
    button: "bg-gray-800 border border-gray-700 hover:border-gray-500",
    buttonText: "text-gray-100",
    buttonHover: "hover:bg-gray-700",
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
    bg: "bg-gradient-to-br from-green-900 to-emerald-800",
    card: "bg-green-800/60 backdrop-blur border border-green-700",
    text: "text-green-50",
    subtext: "text-green-300",
    button: "bg-green-700/80 border border-green-600 hover:border-green-400",
    buttonText: "text-green-50",
    buttonHover: "hover:bg-green-600",
  },
  ocean: {
    id: "ocean",
    name: "Ocean",
    bg: "bg-gradient-to-br from-sky-900 to-blue-800",
    card: "bg-sky-800/60 backdrop-blur border border-sky-700",
    text: "text-sky-50",
    subtext: "text-sky-300",
    button: "bg-sky-700/80 border border-sky-600 hover:border-sky-400",
    buttonText: "text-sky-50",
    buttonHover: "hover:bg-sky-600",
  },
  minimal: {
    id: "minimal",
    name: "Minimal",
    bg: "bg-white",
    card: "bg-white",
    text: "text-black",
    subtext: "text-gray-400",
    button: "border-2 border-black hover:bg-black",
    buttonText: "text-black hover:text-white",
    buttonHover: "",
  },
};

export function getTheme(id: string): Theme {
  return THEMES[id as ThemeId] ?? THEMES.default;
}
