import type { CSSProperties } from "react";
import type { SiteDocument } from "./document";

export type PresetId = "classic" | "modern" | "garden" | "evening";
export type FontPairId = "georgia" | "jost" | "cormorant" | "playfair";
export type ThemeValues = { accent: string; background: string; fonts: FontPairId };
export type SiteTheme = ThemeValues & { preset: PresetId };

// The first preset and the first pair are the look of a document without a theme.
export const THEME_PRESETS: readonly (ThemeValues & { id: PresetId; name: string })[] = [
  { id: "classic", name: "Classic", background: "#ffffff", accent: "#9c3d54", fonts: "georgia" },
  { id: "modern", name: "Modern", background: "#f6f6f4", accent: "#1f4e5f", fonts: "jost" },
  { id: "garden", name: "Garden", background: "#f7f5ec", accent: "#4d6b3c", fonts: "cormorant" },
  { id: "evening", name: "Evening", background: "#1e2433", accent: "#e0b872", fonts: "playfair" },
];

const JOST = '"Jost Variable", system-ui, sans-serif';

export const FONT_PAIRS: readonly {
  id: FontPairId;
  name: string;
  heading: string;
  body: string;
}[] = [
  {
    id: "georgia",
    name: "Georgia and the system font",
    heading: "Georgia, serif",
    body: "system-ui, sans-serif",
  },
  { id: "jost", name: "Jost", heading: JOST, body: JOST },
  {
    id: "cormorant",
    name: "Cormorant Garamond and Nunito Sans",
    heading: '"Cormorant Garamond Variable", Georgia, serif',
    body: '"Nunito Sans Variable", system-ui, sans-serif',
  },
  {
    id: "playfair",
    name: "Playfair Display and Source Sans 3",
    heading: '"Playfair Display Variable", Georgia, serif',
    body: '"Source Sans 3 Variable", system-ui, sans-serif',
  },
];

const COLOR = /^#[0-9a-f]{6}$/i;

/** Tell if the value is `#` and six hexadecimal digits. */
export function isColor(value: unknown): value is string {
  return typeof value === "string" && COLOR.test(value);
}

/**
 * The theme of a document. A bad value uses the value of the preset. A bad preset gives Classic.
 */
export function readTheme(document: SiteDocument): SiteTheme {
  const theme = (
    typeof document.theme === "object" && document.theme !== null ? document.theme : {}
  ) as Partial<Record<keyof SiteTheme, unknown>>;
  // `find` compares IDs, so an inherited key such as `constructor` is not an ID.
  const preset = THEME_PRESETS.find((item) => item.id === theme.preset) ?? THEME_PRESETS[0];
  return {
    preset: preset.id,
    accent: isColor(theme.accent) ? theme.accent : preset.accent,
    background: isColor(theme.background) ? theme.background : preset.background,
    fonts: FONT_PAIRS.find((pair) => pair.id === theme.fonts)?.id ?? preset.fonts,
  };
}

// The relative luminance of WCAG 2.
function luminance(color: string): number {
  const [red, green, blue] = [1, 3, 5].map((start) => {
    const channel = parseInt(color.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** The WCAG 2 contrast ratio of two colours, from 1 to 21. */
export function contrast(first: string, second: string): number {
  const [dark, light] = [luminance(first), luminance(second)].sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
}

const DARK_TEXT = "#2b2622";

/** A text colour with a contrast of 4.5 or more on the background. */
export function textColor(background: string): string {
  if (contrast(DARK_TEXT, background) >= 4.5) return DARK_TEXT;
  return contrast("#000000", background) > contrast("#ffffff", background) ? "#000000" : "#ffffff";
}

/**
 * The CSS custom properties that the blocks read.
 * WARNING: The values go into CSS. Give only a valid colour or an ID from our lists.
 */
export function themeStyle({ accent, background, fonts }: ThemeValues): CSSProperties {
  const pair = FONT_PAIRS.find((item) => item.id === fonts) ?? FONT_PAIRS[0];
  return {
    "--site-color-text": textColor(background),
    "--site-color-background": background,
    "--site-color-accent": accent,
    "--site-font-heading": pair.heading,
    "--site-font-body": pair.body,
  } as CSSProperties;
}
