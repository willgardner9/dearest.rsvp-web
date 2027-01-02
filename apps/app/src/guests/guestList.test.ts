import { describe, expect, it } from "vite-plus/test";
import type { Guest, Party, PlusOne } from "../api";
import {
  countText,
  guestsIn,
  isFlat,
  liveEdit,
  partyTitle,
  removeQuestion,
  searchParties,
  shownParties,
  tagsOf,
  tagColor,
  TAG_COLORS,
} from "./guestList";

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
    guest("Amanda Smith", { phone: "07700 900123", tags: ["uni"] }),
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

  it.each(["aman", "JOHN@X", "the smi", "uni", "#uni", "#FAM", "07700900123", "7700 900"])(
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

describe("shownParties", () => {
  it("keeps_the_party_in_edit_in_list_order", () => {
    expect(shownParties(all, "zzz", "2")).toEqual([priya]);
    expect(shownParties(all, "aman", "2")).toEqual([smiths, priya]);
    expect(shownParties(all, "aman", null)).toEqual([smiths]);
  });

  it("a_selected_tag_shows_the_parties_that_have_it", () => {
    expect(shownParties(all, "", null, "uni")).toEqual([smiths]);
    expect(shownParties(all, "", null, "fam")).toEqual([]);
    expect(shownParties(all, "priya", null, "family")).toEqual([]);
    expect(shownParties(all, "", "2", "family")).toEqual([smiths, priya]);
  });
});

describe("removeQuestion", () => {
  const john = guest("John Smith", { plus_ones: [plusOne("t", "Tom"), plusOne("u")] });
  const family = party("4", [john, guest("Amanda Smith")]);

  it.each([
    ["John Smith", "Remove John Smith, Tom and 1 TBC guest?"],
    ["Amanda Smith", "Remove Amanda Smith?"],
    ["t", "Remove Tom?"],
    ["u", "Remove the TBC guest?"],
  ])("asks_about_%s", (id, question) => {
    expect(removeQuestion(family, id)).toBe(question);
  });

  it("counts_more_than_one_TBC_guest", () => {
    const two = party("5", [guest("A", { plus_ones: [plusOne("1"), plusOne("2")] })]);
    expect(removeQuestion(two, "A")).toBe("Remove A and 2 TBC guests?");
  });
});

describe("table helpers", () => {
  it("gives_each_tag_one_time", () => {
    expect(tagsOf([smiths, { ...priya, tags: ["uni"] }])).toEqual(["family", "uni"]);
  });

  // A party can change between flat and not flat while a row is in edit.
  it.each([
    ["1", "party", true],
    ["1", "new", true],
    ["1", "p1", true],
    ["1", "flat", true],
    ["1", "John Smith", true],
    ["1", "gone", false],
    ["2", "flat", true],
    ["2", "party", true],
    ["2", "Priya Patel", true],
    ["9", "new", false],
    ["1", "tags:party", true],
    ["2", "tags:flat", true],
    ["1", "tags:p1", true],
    ["1", "tags:gone", false],
  ])("the_edit_of_party_%s_row_%s_stays_%s", (partyId, row, stays) => {
    const edit = { partyId, row };
    expect(liveEdit(all, edit)).toEqual(stays ? edit : null);
  });
});

describe("tag colours", () => {
  const order = ["groomsman", "Family", "uni"];

  it("each_tag_of_the_list_has_its_own_colour", () => {
    expect(new Set(order.map((tag) => tagColor(tag, order))).size).toBe(3);
  });

  it("a_new_tag_at_the_end_does_not_change_the_other_colours", () => {
    expect(tagColor("family", [...order, "golf"])).toBe(tagColor("family", order));
  });

  it("a_tag_that_is_not_saved_yet_gets_the_next_colour", () => {
    expect(tagColor("golf", order)).toBe(tagColor("golf", [...order, "golf"]));
  });

  it("the_colours_start_again_after_the_last_one", () => {
    const many = Array.from({ length: TAG_COLORS.length + 1 }, (_, i) => `t${i}`);
    expect(tagColor(many.at(-1)!, many)).toBe(tagColor("t0", many));
  });
});
