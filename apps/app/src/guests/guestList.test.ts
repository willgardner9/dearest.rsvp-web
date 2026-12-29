import { describe, expect, it } from "vite-plus/test";
import type { Party } from "../api";
import { countText, searchParties } from "./guestList";

const guest = (name: string, email: string | null = null, phone: string | null = null) => ({
  id: name,
  name,
  email,
  phone,
});

const smiths: Party = {
  id: "1",
  address: null,
  guests: [guest("John Smith", "john@x.com"), guest("Amanda Smith", null, "07700 900123")],
};
const priya: Party = { id: "2", address: null, guests: [guest("Priya Patel")] };
const all = [smiths, priya];

describe("countText", () => {
  it("counts_guests_and_parties", () => {
    expect(countText([])).toBe("0 guests in 0 parties");
    expect(countText([priya])).toBe("1 guest in 1 party");
    expect(countText(all)).toBe("3 guests in 2 parties");
  });
});

describe("searchParties", () => {
  it("a_blank_query_gives_all_parties", () => {
    expect(searchParties(all, "")).toEqual(all);
    expect(searchParties(all, "  ")).toEqual(all);
  });

  it("a_name_finds_the_full_party", () => {
    expect(searchParties(all, "aman")).toEqual([smiths]);
  });

  it("an_email_finds_the_party", () => {
    expect(searchParties(all, "JOHN@X")).toEqual([smiths]);
  });

  it.each(["07700900123", "7700 900", "07700 900123"])("the_phone_%s_finds_the_party", (query) => {
    expect(searchParties(all, query)).toEqual([smiths]);
  });

  it("a_text_with_a_number_does_not_search_phones", () => {
    expect(searchParties(all, "Table 900")).toEqual([]);
  });

  it("no_match_gives_nothing", () => {
    expect(searchParties(all, "zzz")).toEqual([]);
  });
});
