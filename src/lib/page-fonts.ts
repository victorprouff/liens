import { Montserrat, Nunito, Lora, Playfair_Display } from "next/font/google";
import { GeistMono } from "geist/font/mono";
import type { PageFont } from "@/lib/page-style";

// Self-hosted by next/font at build time (no request to Google from visitors).
// preload: false: a page only downloads the font it actually uses.
const montserrat = Montserrat({ subsets: ["latin"], display: "swap", preload: false });
const nunito = Nunito({ subsets: ["latin"], display: "swap", preload: false });
const lora = Lora({ subsets: ["latin"], display: "swap", preload: false });
const playfair = Playfair_Display({ subsets: ["latin"], display: "swap", preload: false });

/** Class name that sets the font family of a public page ("" = app default, Geist). */
export const PAGE_FONT_CLASS: Record<PageFont, string> = {
  default: "",
  modern: montserrat.className,
  rounded: nunito.className,
  serif: lora.className,
  elegant: playfair.className,
  mono: GeistMono.className,
};
