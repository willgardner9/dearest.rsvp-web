import {
  isColor,
  readTheme,
  THEME_PRESETS,
  type PresetId,
  type SiteDocument,
  type SiteTheme,
  type ThemeValues,
} from "@dearest/blocks";

// Each edit copies each object that it changes, so all the fields that the builder does
// not know stay in the document. If an edit has no effect, it gives the same document.

// The stored theme can be any value. Gives its fields, or no field for a bad value.
function storedTheme({ theme }: SiteDocument): Record<string, unknown> {
  return typeof theme === "object" && theme !== null && !Array.isArray(theme)
    ? (theme as Record<string, unknown>)
    : {};
}

function isSameTheme(first: SiteTheme, second: SiteTheme): boolean {
  return (
    first.preset === second.preset &&
    first.accent === second.accent &&
    first.background === second.background &&
    first.fonts === second.fonts
  );
}

function withTheme(document: SiteDocument, theme: Record<string, unknown>): SiteDocument {
  const changed = { ...document, theme };
  return isSameTheme(readTheme(document), readTheme(changed)) ? document : changed;
}

// A preset replaces the colours and the fonts that the couple changed.
export function applyPreset(document: SiteDocument, preset: PresetId): SiteDocument {
  const {
    accent: _accent,
    background: _background,
    fonts: _fonts,
    ...rest
  } = storedTheme(document);
  return withTheme(document, { ...rest, preset });
}

export function changeTheme(document: SiteDocument, changes: Partial<ThemeValues>): SiteDocument {
  const { preset } = readTheme(document);
  return withTheme(document, { ...storedTheme(document), preset, ...changes });
}

// Gives the colour of a text that the couple typed or pasted, or null for a bad text.
export function colorFromText(text: string): string | null {
  const color = `#${text.trim().replace(/^#/, "")}`;
  return isColor(color) ? color.toLowerCase() : null;
}

// Tells if the theme is the preset, with no colour or font of the couple.
export function isPresetInUse(theme: SiteTheme, preset: PresetId): boolean {
  const values = THEME_PRESETS.find((item) => item.id === preset);
  return values !== undefined && isSameTheme(theme, { ...values, preset });
}
