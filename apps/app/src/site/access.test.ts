import { describe, expect, it } from "vite-plus/test";
import { levelOption, passwordError } from "./access";

describe("passwordError", () => {
  it("password_error_asks_for_an_empty_password", () => {
    expect(passwordError("")).toBe("Enter a password.");
    expect(passwordError("  ")).toBe("Enter a password.");
  });

  it("password_error_rejects_a_long_password", () => {
    expect(passwordError("a".repeat(101))).toBe("Use 100 characters or less.");
  });

  it("password_error_counts_code_points_after_the_trim", () => {
    expect(passwordError(" a ")).toBeNull();
    expect(passwordError("🌻".repeat(100))).toBeNull();
    expect(passwordError(` ${"a".repeat(100)} `)).toBeNull();
  });
});

describe("levelOption", () => {
  it("level_option_keeps_a_level_that_the_page_offers", () => {
    expect(levelOption("open")).toBe("open");
    expect(levelOption("password")).toBe("password");
  });

  it("level_option_selects_nothing_for_a_different_level", () => {
    expect(levelOption("pin")).toBe("");
  });
});
