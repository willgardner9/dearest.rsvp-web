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

  // With a combining mark in its range, a browser builds a letter such as "ź" from two
  // characters of the latin file. That file cannot put the accent in its position.
  it("a_latin_file_has_no_combining_mark", () => {
    const latin = rules.filter((rule) => rule.includes("-latin-wght-"));

    expect(latin).toHaveLength(8);
    for (const rule of latin) {
      const ranges = /unicode-range:([^;]+);/.exec(rule)?.[1].split(",") ?? [];
      expect(ranges.length).toBeGreaterThan(0);
      const marks = ranges.filter((range) => {
        const [first, last = first] = range
          .trim()
          .slice("U+".length)
          .split("-")
          .map((code) => parseInt(code, 16));
        return first <= 0x36f && last >= 0x300;
      });
      expect(marks, rule).toEqual([]);
    }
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
