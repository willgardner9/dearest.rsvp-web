import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { headerSlug, siteUrl, slugError, weddingSlug } from "./slug";

describe("weddingSlug", () => {
  it("weddingSlug_spells_out_ampersand", () => {
    expect(weddingSlug("Alex & Sam")).toBe("alex-and-sam");
  });

  it("weddingSlug_removes_accents", () => {
    expect(weddingSlug("Zoë & José")).toBe("zoe-and-jose");
  });

  it("weddingSlug_joins_other_characters_with_one_dash", () => {
    expect(weddingSlug("  Will + Julia's   Wedding!! 2027 ")).toBe("will-julia-s-wedding-2027");
  });

  it("weddingSlug_of_only_symbols_is_empty", () => {
    expect(weddingSlug("💍 ✨")).toBe("");
  });

  it("weddingSlug_cuts_a_long_name", () => {
    expect(weddingSlug("a".repeat(62) + " bc")).toBe("a".repeat(62));
  });
});

describe("slugError", () => {
  it("slugError_accepts_valid_slugs", () => {
    expect(slugError("abc")).toBeNull();
    expect(slugError("alex-and-sam")).toBeNull();
  });

  it("slugError_names_the_rule", () => {
    expect(slugError("ab")).toBe("Use 3 to 63 characters.");
    expect(slugError("a".repeat(64))).toBe("Use 3 to 63 characters.");
    for (const slug of ["a_b", "-abc", "a--b", "Alex"]) {
      expect(slugError(slug)).toBe("Use letters a to z, numbers and single hyphens.");
    }
  });
});

describe("headerSlug", () => {
  it("headerSlug_uses_the_saved_slug", () => {
    expect(headerSlug({ slug: "our-day" }, "Alex & Sam")).toBe("our-day");
    expect(headerSlug(null, "Alex & Sam")).toBe("alex-and-sam");
    expect(headerSlug(undefined, "Alex & Sam")).toBe("");
  });
});

describe("siteUrl", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("siteUrl_joins_the_base_and_the_slug", () => {
    vi.stubEnv("VITE_SITES_BASE_URL", "https://dearest.rsvp/to");
    expect(siteUrl("alex-and-sam")).toBe("https://dearest.rsvp/to/alex-and-sam");
  });
});
