import { describe, expect, it } from "vite-plus/test";
import type { SiteDocument } from "./document";
import { CLASSIC_THEME, contrast, isColor, readTheme, textColor } from "./theme";

const withTheme = (theme: unknown): SiteDocument => ({ schemaVersion: 1, theme, pages: [] });
const classic = { accent: "#9c3d54", background: "#ffffff" };
const grey = (level: number) => `#${level.toString(16).padStart(2, "0").repeat(3)}`;

describe("readTheme", () => {
  // Each value is in its own array, or `it.each` spreads an empty array into no value.
  it.each(
    [undefined, null, [], "evening", { preset: "evening" }, { fonts: "jost" }].map((v) => [v]),
  )("gives_classic_for %s", (theme) => {
    expect(readTheme(withTheme(theme))).toEqual(classic);
  });

  it("gives_classic_for_a_document_without_a_theme", () => {
    expect(readTheme({ schemaVersion: 1, pages: [] })).toEqual(classic);
  });

  it("keeps_one_own_colour_of_an_old_preset_site", () => {
    expect(readTheme(withTheme({ preset: "evening", accent: "#ABCDEF" }))).toEqual({
      ...classic,
      accent: "#ABCDEF",
    });
  });

  it.each(["red", "#fff", "#12345g", "#123456;", "red;background:url(//x)", 5, null])(
    "a_bad_colour_uses_classic: %s",
    (bad) => {
      expect(readTheme(withTheme({ accent: bad, background: bad }))).toEqual(classic);
    },
  );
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

describe("CLASSIC_THEME", () => {
  it("classic_accent_is_readable", () => {
    expect(contrast(CLASSIC_THEME.accent, CLASSIC_THEME.background)).toBeGreaterThanOrEqual(4.5);
  });
});
