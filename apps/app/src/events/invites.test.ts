import { describe, expect, it } from "vite-plus/test";
import type { Party } from "../api";
import { ApiError } from "../api/client";
import {
  inviteErrorText,
  filterRows,
  personRows,
  peopleIds,
  personClick,
  setInvited,
  tagIds,
} from "./invites";

const person = (id: string, tags: string[] = []) => ({
  id,
  name: id,
  email: null,
  phone: null,
  tags,
});

// A party with host `h` (plus one `p`) and guest `g`.
const party: Party = {
  id: "party",
  name: null,
  tags: ["family"],
  address: null,
  invite_token: "token",
  guests: [
    { ...person("h", ["uni"]), plus_ones: [person("p", ["kids"])] },
    { ...person("g"), plus_ones: [] },
  ],
};

const set = (...ids: string[]) => new Set(ids);

describe("invites", () => {
  it("people_are_in_the_order_of_the_rows", () => {
    expect(peopleIds(party)).toEqual(["h", "p", "g"]);
  });

  it("set_invited_gives_only_the_ids_that_change", () => {
    expect(setInvited(["h", "g"], true, set("h"))).toEqual({ add: ["g"], remove: [] });
    expect(setInvited(["h", "g"], false, set("h"))).toEqual({ add: [], remove: ["h"] });
    expect(setInvited([], false, set("h"))).toEqual({ add: [], remove: [] });
  });

  it("a_click_on_a_host_changes_its_plus_ones_also", () => {
    expect(personClick(party, "h", set())).toEqual({ add: ["h", "p"], remove: [] });
    expect(personClick(party, "h", set("h", "p"))).toEqual({ add: [], remove: ["h", "p"] });
  });

  it("a_click_on_a_plus_one_changes_only_that_one", () => {
    expect(personClick(party, "p", set("h", "p"))).toEqual({ add: [], remove: ["p"] });
    expect(personClick(party, "p", set())).toEqual({ add: ["p"], remove: [] });
  });

  it("a_tag_gives_the_people_that_it_names", () => {
    expect(tagIds([party], "family")).toEqual(["h", "p", "g"]);
    expect(tagIds([party], "uni")).toEqual(["h", "p"]);
    expect(tagIds([party], "kids")).toEqual(["p"]);
    expect(tagIds([party], "none")).toEqual([]);
  });

  it("a_refused_change_says_that_the_guest_list_changed", () => {
    expect(inviteErrorText(new ApiError(400, { error: "invalid_input" }))).toBe(
      "The guest list changed. Try again.",
    );
    expect(inviteErrorText(new ApiError(500, { error: "internal" }))).toBe(
      "Something went wrong. Try again.",
    );
  });
});

describe("person rows", () => {
  const other: Party = {
    ...party,
    id: "other",
    name: "The Others",
    tags: [],
    guests: [{ ...person("z", ["university"]), phone: "07700 900123", plus_ones: [] }],
  };
  const all = [party, other];
  const ids = (query: string, tag: string | null = null) =>
    filterRows(personRows(all), all, tag, query).map((row) => row.id);

  it("each_person_is_a_row_in_the_order_of_the_guest_list", () => {
    expect(ids("")).toEqual(["h", "p", "g", "z"]);
  });

  it("a_row_says_who_it_comes_with", () => {
    const [h, p, , z] = personRows(all);
    expect(h.detail).toBe("h, g +1");
    expect(p.detail).toBe("Guest of h");
    expect(z.detail).toBe("The Others");
    expect(h.tags).toEqual(["family", "uni"]);
  });

  it("a_selected_tag_and_a_name_both_limit_the_rows", () => {
    expect(ids("", "uni")).toEqual(["h", "p"]);
    expect(ids("p", "uni")).toEqual(["p"]);
    expect(ids("z", "family")).toEqual([]);
  });

  it("a_full_tag_shows_the_people_that_the_tag_names", () => {
    expect(ids("#uni")).toEqual(["h", "p"]);
    expect(ids("#Family ")).toEqual(["h", "p", "g"]);
  });

  it("a_part_of_a_tag_shows_the_people_that_have_the_tag", () => {
    expect(ids("#univ")).toEqual(["z"]);
    expect(ids("#kid")).toEqual(["p"]);
    expect(ids("#none")).toEqual([]);
  });

  it("a_search_looks_at_the_name_the_party_the_tags_and_the_phone", () => {
    expect(ids("Others")).toEqual(["z"]);
    expect(ids("900123")).toEqual(["z"]);
  });
});
