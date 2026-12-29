import { describe, expect, it } from "vite-plus/test";
import { isPassword } from "./password";
import type { PublishedSite } from "./siteSource";

const siteWith = (password: string | null): PublishedSite => ({
  name: "Alex & Sam",
  publishedAt: "2026-11-27T10:00:00Z",
  securityLevel: "password",
  password,
  weddingDate: null,
  document: null,
});

describe("isPassword", () => {
  it.each(["Sunflower", "sunflower", " SUNFLOWER "])("accepts %j", (given) => {
    expect(isPassword(siteWith("Sunflower"), given)).toBe(true);
  });

  it.each(["sun flower", "", undefined])("rejects %j", (given) => {
    expect(isPassword(siteWith("Sunflower"), given)).toBe(false);
  });

  it("ignores_the_unicode_form", () => {
    const composed = "Zoë".normalize("NFC");
    const decomposed = "Zoë".normalize("NFD");

    expect(composed).not.toBe(decomposed);
    expect(isPassword(siteWith(composed), decomposed)).toBe(true);
    expect(isPassword(siteWith(decomposed), composed)).toBe(true);
  });

  it("normalizes_after_the_lower_case", () => {
    // "J\u030C" has no composed form. Its lower case has one: "\u01F0".
    expect(isPassword(siteWith("J\u030C"), "\u01F0")).toBe(true);
  });

  it.each([null, "", "  "])("a_blank_password_stays_locked: %j", (password) => {
    for (const given of [password ?? undefined, "", " ", "null", undefined]) {
      expect(isPassword(siteWith(password), given)).toBe(false);
    }
  });
});
