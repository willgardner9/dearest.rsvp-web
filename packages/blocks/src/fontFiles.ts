// The font files that a guest page preloads: basic Latin, upright, heading font first.
// This is a separate export of the package, so that the builder does not load it.
import cormorant from "@fontsource-variable/cormorant-garamond/files/cormorant-garamond-latin-wght-normal.woff2";
import jost from "@fontsource-variable/jost/files/jost-latin-wght-normal.woff2";
import nunito from "@fontsource-variable/nunito-sans/files/nunito-sans-latin-wght-normal.woff2";
import playfair from "@fontsource-variable/playfair-display/files/playfair-display-latin-wght-normal.woff2";
import sourceSans from "@fontsource-variable/source-sans-3/files/source-sans-3-latin-wght-normal.woff2";
import type { FontPairId } from "./theme";

export const PRELOAD_FONTS: Record<FontPairId, string[]> = {
  georgia: [],
  jost: [jost],
  cormorant: [cormorant, nunito],
  playfair: [playfair, sourceSans],
};
