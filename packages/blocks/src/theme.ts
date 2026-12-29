import type { CSSProperties } from "react";
import type { SiteDocument } from "./document";

export type SiteTheme = { accent: string; background: string };

// The one theme of a website. The couple can change its two colours.
export const CLASSIC_THEME: SiteTheme = { accent: "#9c3d54", background: "#ffffff" };

const COLOR = /^#[0-9a-f]{6}$/i;

/** Tell if the value is `#` and six hexadecimal digits. */
export function isColor(value: unknown): value is string {
  return typeof value === "string" && COLOR.test(value);
}

/** The theme of a document. A missing or bad colour uses the colour of Classic. */
export function readTheme(document: SiteDocument): SiteTheme {
  const theme = (
    typeof document.theme === "object" && document.theme !== null ? document.theme : {}
  ) as Partial<Record<keyof SiteTheme, unknown>>;
  return {
    accent: isColor(theme.accent) ? theme.accent : CLASSIC_THEME.accent,
    background: isColor(theme.background) ? theme.background : CLASSIC_THEME.background,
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
 * WARNING: The values go into CSS. Give only a valid colour.
 */
export function themeStyle({ accent, background }: SiteTheme): CSSProperties {
  return {
    "--site-color-text": textColor(background),
    "--site-color-background": background,
    "--site-color-accent": accent,
    "--site-font-heading": "Georgia, serif",
    "--site-font-body": "system-ui, sans-serif",
  } as CSSProperties;
}
