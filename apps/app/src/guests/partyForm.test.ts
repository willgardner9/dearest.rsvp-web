import { describe, expect, it } from "vite-plus/test";
import type { Party } from "../api";
import {
  cleanTags,
  toBody,
  without,
  withEdit,
  withNewGuest,
  withNewPlusOne,
  withParty,
  withTags,
  type GuestFields,
} from "./partyForm";

const contact = { email: null, phone: null, tags: [] };
const party: Party = {
  id: "p1",
  name: "The Smiths",
  tags: ["family"],
  address: null,
  invite_token: "t",
  guests: [
    { id: "john", name: "John", ...contact, plus_ones: [{ id: "tbc", name: null, ...contact }] },
    { id: "amanda", name: "Amanda", ...contact, tags: ["uni"], plus_ones: [] },
  ],
};
const body = toBody(party);
const fields = { name: " Tom ", email: " a@x.com ", phone: "", tags: ["#Kid"] };

describe("cleanTags", () => {
  it("gives_small_letters_without_marks_or_duplicates", () => {
    expect(cleanTags(["#Uni", "uni", " a b ", "c,d", "#"])).toEqual(["uni", "a", "b", "c", "d"]);
  });
});

describe("party bodies", () => {
  it("keeps_each_id", () => {
    expect(body.guests.map((guest) => guest.id)).toEqual(["john", "amanda"]);
    expect(body.guests[0].plus_ones[0].id).toBe("tbc");
    expect(body).not.toHaveProperty("invite_token");
  });

  it("changes_the_party_fields", () => {
    const changed = withParty(body, { name: "  ", tags: ["A"], address: " 1 High St\nLeeds " });
    expect(changed.name).toBeNull();
    expect(changed.tags).toEqual(["a"]);
    expect(changed.address).toBe("1 High St\nLeeds");
    expect(changed.guests).toEqual(body.guests);
  });

  it("adds_a_guest_and_a_tbc_plus_one", () => {
    expect(withNewGuest(body, fields).guests[2]).toMatchObject({
      id: null,
      name: "Tom",
      plus_ones: [],
    });
    expect(withNewPlusOne(body, "amanda").guests[1].plus_ones).toEqual([
      { id: null, name: null, ...contact },
    ]);
  });

  it("removes_a_host_with_its_plus_ones_or_one_plus_one", () => {
    expect(without(body, "john").guests.map((guest) => guest.id)).toEqual(["amanda"]);
    expect(without(body, "tbc").guests[0].plus_ones).toEqual([]);
    expect(without(body, "tbc").guests).toHaveLength(2);
  });
});

describe("withTags", () => {
  it("changes_only_the_tags_of_the_party", () => {
    expect(withTags(body, "party", ["#Uni"])).toEqual({ ...body, tags: ["uni"] });
  });

  it("changes_only_the_tags_of_a_guest_or_a_plus_one", () => {
    const guest = withTags(body, "amanda", ["A"]);
    expect(guest.guests[1]).toEqual({ ...body.guests[1], tags: ["a"] });
    const plus = withTags(body, "tbc", ["kid"]);
    expect(plus.guests[0].plus_ones[0]).toEqual({ ...body.guests[0].plus_ones[0], tags: ["kid"] });
    expect(plus.guests[0].tags).toEqual([]);
  });

  // A flat row shows the party tags and the guest tags as one list.
  it("puts_the_list_of_a_flat_row_on_its_guest", () => {
    const changed = withTags(body, "flat", ["new"]);
    expect(changed.tags).toEqual([]);
    expect(changed.guests[0].tags).toEqual(["new"]);
    expect(changed.guests[1]).toEqual(body.guests[1]);
  });
});

// A guest can name a plus one after the form got its values.
describe("withEdit", () => {
  const [host, other] = body.guests;
  const plusOnes = [{ ...host.plus_ones[0], name: "Sam" }];
  const named = { ...body, guests: [{ ...host, plus_ones: plusOnes }, other] };
  const blank: GuestFields = { name: "", email: "", phone: "", tags: [] };
  const john = { name: "John", email: "", phone: "", tags: [] };
  const noParty = { name: "", tags: [], address: "" };
  const edit = (id: string, shown: typeof blank, changes: Partial<typeof blank>) =>
    withEdit(named, id, { guest: shown }, { guest: { ...shown, ...changes }, party: noParty });

  it("changes_only_the_field_that_the_user_changed", () => {
    const changed = edit("tbc", blank, { email: " s@x.com " });
    expect(changed.guests[0].plus_ones[0]).toEqual({
      id: "tbc",
      ...contact,
      name: "Sam",
      email: "s@x.com",
    });
    expect(changed.guests[0].name).toBe("John");
  });

  it("sends_the_typed_name", () => {
    expect(edit("tbc", blank, { name: " Alex " }).guests[0].plus_ones[0].name).toBe("Alex");
    expect(edit("tbc", { ...blank, name: "Sam" }, { name: " " }).guests[0].plus_ones[0].name).toBe(
      null,
    );
    expect(edit("john", john, { name: " Johnny " }).guests[0].name).toBe("Johnny");
  });

  it("changes_each_field_of_a_guest", () => {
    const typed = { name: "Tom", email: " a@x.com ", phone: "1", tags: ["#Kid"] };
    const changed = edit("john", john, typed);
    const saved = { id: "john", name: "Tom", email: "a@x.com", phone: "1", tags: ["kid"] };
    expect(changed.guests[0]).toMatchObject(saved);
    expect(changed.guests[1]).toEqual(named.guests[1]);
  });

  it("changes_nothing_with_no_change", () => {
    expect(edit("john", john, { name: " John " })).toEqual(named);
    expect(edit("tbc", blank, { tags: [] })).toEqual(named);
  });

  // A flat row shows the party tags and the guest tags as one list.
  describe("of a flat row", () => {
    const shown = {
      guest: { ...john, tags: ["family"] },
      party: { name: "The Smiths", tags: ["family"], address: "" },
    };
    const server = { ...named, address: "1 High St" };

    it("puts_a_changed_list_of_tags_on_the_guest", () => {
      const guest = { ...shown.guest, tags: ["family", "new"] };
      const changed = withEdit(server, "john", shown, { guest, party: shown.party });
      expect(changed.tags).toEqual([]);
      expect(changed.guests[0].tags).toEqual(["family", "new"]);
      expect(changed.address).toBe("1 High St");
    });

    it("changes_only_the_party_field_that_the_user_changed", () => {
      const party = { ...shown.party, name: "The Joneses" };
      const changed = withEdit(server, "john", shown, { guest: shown.guest, party });
      expect(changed).toEqual({ ...server, name: "The Joneses" });
    });
  });
});
