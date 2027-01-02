import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { headerSlug, inviteUrl, siteUrl, slugChanged, slugError, slugFromText } from "./slug";

describe("slugFromText", () => {
  it("slugFromText_spells_out_ampersand", () => {
    expect(slugFromText("Alex & Sam")).toBe("alex-and-sam");
  });

  it("slugFromText_removes_accents", () => {
    expect(slugFromText("Zoë & José")).toBe("zoe-and-jose");
  });

  it("slugFromText_joins_other_characters_with_one_dash", () => {
    expect(slugFromText("  Will + Julia's   Wedding!! 2027 ")).toBe("will-julia-s-wedding-2027");
  });

  it("slugFromText_of_only_symbols_is_empty", () => {
    expect(slugFromText("💍 ✨")).toBe("");
  });

  it("slugFromText_cuts_a_long_name", () => {
    expect(slugFromText("a".repeat(62) + " bc")).toBe("a".repeat(62));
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

describe("inviteUrl", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("the_invite_link_has_the_slug_and_the_token", () => {
    vi.stubEnv("VITE_SITES_BASE_URL", "https://dearest.rsvp/to");
    expect(inviteUrl("alex-and-sam", "abc123")).toBe(
      "https://dearest.rsvp/to/alex-and-sam?invite=abc123",
    );
  });
});

describe("slugChanged", () => {
  it("slug_changed", () => {
    expect(slugChanged("alex-and-sam", "alex-and-sam")).toBe(false);
    expect(slugChanged("  Alex-And-Sam ", "alex-and-sam")).toBe(false);
    expect(slugChanged("alex", "alex-and-sam")).toBe(true);
    expect(slugChanged("travel", undefined)).toBe(false);
  });
});
