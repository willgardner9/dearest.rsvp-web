import { describe, expect, it } from "vite-plus/test";
import type { Party } from "../api";
import {
  cleanTags,
  toBody,
  without,
  withGuest,
  withNewGuest,
  withNewPlusOne,
  withParty,
  withTags,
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
    { id: "amanda", name: "Amanda", ...contact, tags: ["vegan"], plus_ones: [] },
  ],
};
const body = toBody(party);
const fields = { name: " Tom ", email: " a@x.com ", phone: "", tags: ["#Kid"] };

describe("cleanTags", () => {
  it("gives_small_letters_without_marks_or_duplicates", () => {
    expect(cleanTags(["#Vegan", "vegan", " a b ", "c,d", "#"])).toEqual([
      "vegan",
      "a",
      "b",
      "c",
      "d",
    ]);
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

  it("changes_a_guest_or_a_plus_one", () => {
    const saved = { name: "Tom", email: "a@x.com", phone: null, tags: ["kid"] };
    expect(withGuest(body, "amanda", fields).guests[1]).toMatchObject({ id: "amanda", ...saved });
    const plus = withGuest(body, "tbc", fields);
    expect(plus.guests[0].plus_ones[0]).toEqual({ id: "tbc", ...saved });
    expect(plus.guests[0].name).toBe("John");
  });

  it("a_plus_one_can_have_a_blank_name", () => {
    const changed = withGuest(body, "tbc", { ...fields, name: " " });
    expect(changed.guests[0].plus_ones[0].name).toBeNull();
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
