import { describe, expect, it } from "vite-plus/test";
import type { SiteDocument } from "./document";
import { contrast, FONT_PAIRS, isColor, readTheme, textColor, THEME_PRESETS } from "./theme";

const withTheme = (theme: unknown): SiteDocument => ({ schemaVersion: 1, theme, pages: [] });
const classic = { preset: "classic", accent: "#9c3d54", background: "#ffffff", fonts: "georgia" };
const evening = { preset: "evening", accent: "#e0b872", background: "#1e2433", fonts: "playfair" };
const grey = (level: number) => `#${level.toString(16).padStart(2, "0").repeat(3)}`;

describe("readTheme", () => {
  it.each([
    undefined,
    null,
    [],
    "evening",
    { font: "serif" },
    { preset: "constructor" },
    { preset: 5 },
  ])("gives_classic_for %s", (theme) => {
    expect(readTheme(withTheme(theme))).toEqual(classic);
  });

  it("gives_classic_for_a_document_without_a_theme", () => {
    expect(readTheme({ schemaVersion: 1, pages: [] })).toEqual(classic);
  });

  it("gives_the_values_of_the_preset", () => {
    expect(readTheme(withTheme({ preset: "evening" }))).toEqual(evening);
  });

  it("an_override_wins_over_the_preset", () => {
    expect(readTheme(withTheme({ preset: "evening", accent: "#ABCDEF", fonts: "jost" }))).toEqual({
      ...evening,
      accent: "#ABCDEF",
      fonts: "jost",
    });
  });

  it.each(["red", "#fff", "#12345g", "#123456;", "red;background:url(//x)", 5, null])(
    "a_bad_colour_uses_the_colour_of_the_preset: %s",
    (bad) => {
      const theme = { preset: "evening", accent: bad, background: bad };

      expect(readTheme(withTheme(theme))).toEqual(evening);
    },
  );

  it.each(["arial", "constructor"])("a_bad_font_pair_uses_the_pair_of_the_preset: %s", (bad) => {
    expect(readTheme(withTheme({ preset: "evening", fonts: bad }))).toEqual(evening);
  });
});

describe("isColor", () => {
  it("accepts_only_six_hexadecimal_digits", () => {
    expect(isColor("#0aF9b3")).toBe(true);
    expect(isColor("0af9b3")).toBe(false);
    expect(isColor("#0af9b3\n")).toBe(false);
  });
});

describe("contrast", () => {
  it("contrast", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21);
    expect(contrast("#9c3d54", "#9c3d54")).toBe(1);
    expect(contrast("#ffffff", "#9c3d54")).toBe(contrast("#9c3d54", "#ffffff"));
  });
});

describe("textColor", () => {
  it("text_color", () => {
    expect(textColor("#ffffff")).toBe("#2b2622");
    expect(textColor("#1e2433")).toBe("#ffffff");
    expect(contrast(textColor("#767676"), "#767676")).toBeGreaterThanOrEqual(4.5);
  });

  it("text_is_readable_on_each_grey", () => {
    for (let level = 0; level < 256; level++) {
      const background = grey(level);

      expect(contrast(textColor(background), background)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("THEME_PRESETS", () => {
  it("each_preset_accent_is_readable", () => {
    for (const { accent, background } of THEME_PRESETS) {
      expect(contrast(accent, background)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("each_preset_has_a_font_pair", () => {
    const ids = FONT_PAIRS.map((pair) => pair.id);

    for (const { fonts } of THEME_PRESETS) expect(ids).toContain(fonts);
  });
});
