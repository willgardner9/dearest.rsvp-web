import { describe, expect, it } from "vite-plus/test";
import type { Party } from "../api";
import { ApiError } from "../api/client";
import {
  draftInvites,
  editDraft,
  forgetSent,
  inviteErrorText,
  inviteView,
  partyState,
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

  it("party_state_is_off_part_or_on", () => {
    expect(partyState(party, set())).toBe("off");
    expect(partyState(party, set("h"))).toBe("part");
    expect(partyState(party, set("h", "p", "g"))).toBe("on");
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

describe("invite view", () => {
  const other: Party = {
    ...party,
    id: "other",
    tags: [],
    guests: [{ ...person("z", ["university"]), plus_ones: [] }],
  };
  const all = [party, other];

  it("with_no_filter_it_names_all_people", () => {
    const view = inviteView(all, null, "");
    expect(view.targetIds).toEqual(["h", "p", "g", "z"]);
    expect(view.scope).toBe("all");
  });

  // The chip shows the full party, but the buttons change only the people of the tag.
  it("a_tag_names_only_the_people_of_the_tag", () => {
    const view = inviteView(all, "uni", "");
    expect(view.shown).toEqual([party]);
    expect(view.targetIds).toEqual(["h", "p"]);
    expect(view.scope).toBe("#uni");
  });

  it("a_search_and_a_tag_work_together", () => {
    expect(inviteView(all, "family", "z").shown).toEqual([]);
    expect(inviteView(all, null, "z").targetIds).toEqual(["z"]);
    expect(inviteView(all, "uni", "g").scope).toBe("shown");
  });

  it("a_tag_that_is_gone_is_no_filter", () => {
    const view = inviteView(all, "gone", "");
    expect(view.tag).toBeNull();
    expect(view.shown).toEqual(all);
  });
});

describe("draft invites", () => {
  const none: ReadonlyMap<string, boolean> = new Map();

  it("a_tick_is_not_a_change_until_it_differs_from_the_saved_list", () => {
    const on = editDraft(none, { add: ["g"], remove: [] });
    expect(draftInvites([party], set("h"), on).change).toEqual({ add: ["g"], remove: [] });
    const off = editDraft(on, { add: [], remove: ["g"] });
    expect(draftInvites([party], set("h"), off).change).toEqual({ add: [], remove: [] });
  });

  it("the_boxes_show_the_saved_list_with_the_edits", () => {
    const edits = editDraft(none, { add: ["g"], remove: ["h"] });
    expect(draftInvites([party], set("h", "p"), edits).invited).toEqual(set("p", "g"));
  });

  it("an_edit_for_a_removed_guest_is_not_sent", () => {
    const edits = editDraft(none, { add: ["gone", "g"], remove: [] });
    expect(draftInvites([party], set(), edits).change).toEqual({ add: ["g"], remove: [] });
  });

  // A tick during a save must stay after the save.
  it("a_save_forgets_only_what_it_sent", () => {
    const edits = editDraft(none, { add: ["g"], remove: ["h"] });
    const later = editDraft(edits, { add: ["h", "p"], remove: [] });
    const left = forgetSent(later, { add: ["g"], remove: ["h"] });
    expect([...left]).toEqual([
      ["h", true],
      ["p", true],
    ]);
  });
});
