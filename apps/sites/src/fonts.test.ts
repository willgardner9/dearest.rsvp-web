import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { FONT_PAIRS } from "@dearest/blocks";
import { PRELOAD_FONTS } from "@dearest/blocks/fontFiles";
import { describe, expect, it } from "vite-plus/test";

const css = readFileSync(fileURLToPath(import.meta.resolve("@dearest/blocks/fonts.css")), "utf8");
const rules = css.match(/@font-face\s*\{[^}]*\}/g) ?? [];

describe("fonts.css", () => {
  it("each_font_of_a_pair_has_a_font_face", () => {
    // The quoted names in the font lists are the fonts that we serve.
    const names = FONT_PAIRS.flatMap((pair) => [pair.heading, pair.body]).flatMap(
      (list) => list.match(/"[^"]+"/g) ?? [],
    );

    expect(names.length).toBeGreaterThan(0);
    for (const name of names) {
      expect(
        rules.some((rule) => rule.includes(`font-family: ${name};`)),
        name,
      ).toBe(true);
    }
  });

  it("each_font_face_swaps", () => {
    expect(rules).toHaveLength(16);
    expect(css.match(/font-display: swap/g)).toHaveLength(rules.length);
  });

  it("no_font_comes_from_a_third_party", () => {
    expect(css).not.toContain("http");
    expect(css).not.toContain("url(//");
    expect(css).not.toContain('url("//');
  });
});

describe("PRELOAD_FONTS", () => {
  it("preloads_only_the_fonts_of_the_pair", () => {
    const { georgia, jost, cormorant, playfair } = PRELOAD_FONTS;

    expect([georgia, jost, cormorant, playfair].map((urls) => urls.length)).toEqual([0, 1, 2, 2]);
    for (const url of Object.values(PRELOAD_FONTS).flat()) {
      expect(url).toContain("latin-wght-normal");
    }
    // The heading font is first.
    expect(cormorant[0]).toContain("cormorant-garamond");
    expect(playfair[0]).toContain("playfair-display");
  });
});
