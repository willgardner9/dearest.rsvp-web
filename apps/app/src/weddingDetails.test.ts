import { describe, expect, it } from "vite-plus/test";
import { weddingDateError, weddingNameError } from "./weddingDetails";

describe("weddingNameError", () => {
  it("rejects_an_empty_name", () => {
    expect(weddingNameError("")).toBe("Enter a wedding name.");
    expect(weddingNameError("  ")).toBe("Enter a wedding name.");
  });

  it("rejects_a_name_of_201_characters", () => {
    expect(weddingNameError("a".repeat(201))).toBe("Use 200 characters or less.");
  });

  it("accepts_a_name_with_spaces_around_it", () => {
    expect(weddingNameError(" a ")).toBeNull();
  });

  it("counts_code_points", () => {
    expect(weddingNameError("🌻".repeat(200))).toBeNull();
  });
});

describe("weddingDateError", () => {
  it("accepts_no_date", () => {
    expect(weddingDateError("")).toBeNull();
  });

  it("accepts_the_first_and_the_last_year", () => {
    expect(weddingDateError("2000-01-01")).toBeNull();
    expect(weddingDateError("2100-12-31")).toBeNull();
  });

  it("rejects_a_year_out_of_range", () => {
    for (const date of ["1999-12-31", "2101-01-01", "0027-06-12"]) {
      expect(weddingDateError(date)).toBe("Enter a year from 2000 to 2100.");
    }
  });
});
