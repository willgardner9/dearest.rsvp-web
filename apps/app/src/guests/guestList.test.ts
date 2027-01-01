import { describe, expect, it } from "vite-plus/test";
import type { Guest, Party, PlusOne } from "../api";
import { countText, guestsIn, isFlat, partyTitle, searchParties } from "./guestList";

const plusOne = (id: string, name: string | null = null): PlusOne => ({
  id,
  name,
  email: null,
  phone: null,
  tags: [],
});

const guest = (name: string, values: Partial<Guest> = {}): Guest => ({
  id: name,
  name,
  email: null,
  phone: null,
  tags: [],
  plus_ones: [],
  ...values,
});

const party = (id: string, guests: Guest[], values: Partial<Party> = {}): Party => ({
  id,
  name: null,
  tags: [],
  address: null,
  invite_token: "t",
  guests,
  ...values,
});

const smiths = party(
  "1",
  [
    guest("John Smith", { email: "john@x.com", plus_ones: [plusOne("p1")] }),
    guest("Amanda Smith", { phone: "07700 900123", tags: ["vegan"] }),
  ],
  { name: "The Smiths", tags: ["family"] },
);
const priya = party("2", [guest("Priya Patel")]);
const all = [smiths, priya];

describe("counts and titles", () => {
  it("counts_guests_plus_ones_and_parties", () => {
    expect(guestsIn(smiths)).toBe(3);
    expect(countText([])).toBe("0 guests in 0 parties");
    expect(countText([priya])).toBe("1 guest in 1 party");
    expect(countText(all)).toBe("4 guests in 2 parties");
  });

  it("the_title_is_the_name_or_the_guests", () => {
    expect(partyTitle(smiths)).toBe("The Smiths");
    expect(partyTitle({ ...smiths, name: null })).toBe("John Smith, Amanda Smith +1");
    expect(partyTitle(priya)).toBe("Priya Patel");
  });

  it("only_one_guest_without_a_plus_one_or_a_name_is_flat", () => {
    expect(isFlat(priya)).toBe(true);
    expect(isFlat(smiths)).toBe(false);
    expect(isFlat({ ...priya, name: "Patels" })).toBe(false);
    expect(isFlat(party("3", [guest("A", { plus_ones: [plusOne("p")] })]))).toBe(false);
  });
});

describe("searchParties", () => {
  it("a_blank_query_gives_all_parties", () => {
    expect(searchParties(all, "")).toEqual(all);
    expect(searchParties(all, "  ")).toEqual(all);
  });

  it.each(["aman", "JOHN@X", "the smi", "vegan", "#vegan", "#FAM", "07700900123", "7700 900"])(
    "the_query_%s_finds_the_full_party",
    (query) => {
      expect(searchParties(all, query)).toEqual([smiths]);
    },
  );

  it("a_plus_one_with_a_name_finds_the_party", () => {
    const named = party("3", [guest("A", { plus_ones: [plusOne("p", "Tom Lee")] })]);
    expect(searchParties([...all, named], "tom")).toEqual([named]);
  });

  it.each(["#john", "#smiths", "Table 900", "zzz"])("the_query_%s_finds_nothing", (query) => {
    expect(searchParties(all, query)).toEqual([]);
  });
});
