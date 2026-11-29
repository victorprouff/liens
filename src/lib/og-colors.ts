/**
 * Hex colours of each theme, for images generated server-side (link previews),
 * where Tailwind classes are not available. Keep in sync with themes.ts.
 */
export interface OgColors {
  from: string;
  to: string;
  text: string;
  subtext: string;
  /** Background of the link "pills". */
  pill: string;
  pillBorder: string;
}

const light = (from: string, to: string, text: string, subtext: string, pillBorder: string): OgColors =>
  ({ from, to, text, subtext, pill: "rgba(255,255,255,0.75)", pillBorder });
const dark = (from: string, to: string, text: string, subtext: string, pillBorder: string): OgColors =>
  ({ from, to, text, subtext, pill: "rgba(255,255,255,0.10)", pillBorder });

export const OG_COLORS: Record<string, OgColors> = {
  default: light("#f9fafb", "#f3f4f6", "#111827", "#6b7280", "#d1d5db"),
  dark: dark("#030712", "#0f172a", "#ffffff", "#9ca3af", "rgba(255,255,255,0.2)"),
  sunset: light("#ffedd5", "#fce7f3", "#431407", "#c2410c", "#fed7aa"),
  forest: light("#f0fdf4", "#d1fae5", "#022c22", "#047857", "#a7f3d0"),
  ocean: light("#f0f9ff", "#cffafe", "#082f49", "#0369a1", "#bae6fd"),
  chocolate: dark("#1c1917", "#451a03", "#fffbeb", "#fcd34d", "rgba(146,64,14,0.5)"),
  chocolatenoir: dark("#0c0a09", "#171717", "#fafaf9", "#fde68a", "rgba(120,53,15,0.4)"),
  chocolatlait: light("#fffbeb", "#f5f5f4", "#292524", "#b45309", "#fde68a"),
  minimal: { from: "#f4f4f5", to: "#f4f4f5", text: "#18181b", subtext: "#71717a", pill: "#ffffff", pillBorder: "#18181b" },
  nuit: dark("#2e1065", "#1e1b4b", "#f5f3ff", "#c4b5fd", "rgba(109,40,217,0.4)"),
  rose: light("#fff1f2", "#fce7f3", "#4c0519", "#e11d48", "#fecdd3"),
  aurora: dark("#134e4a", "#3b0764", "#f0fdfa", "#5eead4", "rgba(13,148,136,0.3)"),
  sable: light("#fef3c7", "#fefce8", "#451a03", "#b45309", "#fcd34d"),
  ecarlate: dark("#450a0a", "#881337", "#fef2f2", "#fca5a5", "rgba(185,28,28,0.4)"),
};

const HEX = /^#[0-9a-f]{6}$/i;

/** Colours for a theme; the custom theme uses the user's own colours. */
export function ogColorsFor(
  theme: string,
  custom?: { bgColor: string | null; textColor: string | null; buttonColor: string | null } | null,
): OgColors {
  if (theme === "custom" && custom) {
    const bg = custom.bgColor && HEX.test(custom.bgColor) ? custom.bgColor : "#ffffff";
    const text = custom.textColor && HEX.test(custom.textColor) ? custom.textColor : "#111111";
    const button = custom.buttonColor && HEX.test(custom.buttonColor) ? custom.buttonColor : text;
    return { from: bg, to: bg, text, subtext: text, pill: "rgba(255,255,255,0.15)", pillBorder: button };
  }
  return OG_COLORS[theme] ?? OG_COLORS.sunset;
}
