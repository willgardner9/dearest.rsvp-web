import { isColor, readTheme, type SiteDocument, type SiteTheme } from "@dearest/blocks";

// Each edit copies each object that it changes, so all the fields that the builder does
// not know stay in the document. If an edit has no effect, it gives the same document.

// The stored theme can be any value. Gives its fields, or no field for a bad value.
function storedTheme({ theme }: SiteDocument): Record<string, unknown> {
  return typeof theme === "object" && theme !== null && !Array.isArray(theme)
    ? (theme as Record<string, unknown>)
    : {};
}

function withTheme(document: SiteDocument, theme: Record<string, unknown>): SiteDocument {
  const changed = { ...document, theme };
  const before = readTheme(document);
  const after = readTheme(changed);
  const same = before.accent === after.accent && before.background === after.background;
  return same ? document : changed;
}

export function changeTheme(document: SiteDocument, changes: Partial<SiteTheme>): SiteDocument {
  return withTheme(document, { ...storedTheme(document), ...changes });
}

// Removes the colours of the couple, so the website uses the colours of Classic.
export function resetColors(document: SiteDocument): SiteDocument {
  const { accent: _accent, background: _background, ...rest } = storedTheme(document);
  return withTheme(document, rest);
}

// Gives the colour of a text that the couple typed or pasted, or null for a bad text.
export function colorFromText(text: string): string | null {
  const color = `#${text.trim().replace(/^#/, "")}`;
  return isColor(color) ? color.toLowerCase() : null;
}
