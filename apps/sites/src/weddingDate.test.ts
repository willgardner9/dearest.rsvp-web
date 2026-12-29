import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { formatWeddingDate, parseWeddingDate } from "./weddingDate";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("parseWeddingDate", () => {
  it.each(["2027-06-12", "2028-02-29"])("parse_accepts_a_real_day: %s", (value) => {
    expect(parseWeddingDate(value)).toBe(value);
  });

  it.each([
    "2027-02-29",
    "2027-13-01",
    "2027-6-1",
    "12/06/2027",
    "2027-06-12T00:00:00Z",
    "",
    null,
    undefined,
    5,
  ])("parse_rejects %s", (value) => {
    expect(parseWeddingDate(value)).toBeNull();
  });
});

describe("formatWeddingDate", () => {
  it.each([
    ["2027-06-12", "Saturday 12 June 2027"],
    ["2027-01-01", "Friday 1 January 2027"],
  ])("format_gives_the_day_in_words: %s", (date, words) => {
    expect(formatWeddingDate(date)).toBe(words);
  });

  // The module can make its formatter when it loads. Thus load it again after the change.
  it("format_ignores_the_time_zone_of_the_server", async () => {
    vi.stubEnv("TZ", "America/Los_Angeles");
    vi.resetModules();
    const module = await import("./weddingDate");

    expect(module.formatWeddingDate("2027-06-12")).toBe("Saturday 12 June 2027");
  });
});
