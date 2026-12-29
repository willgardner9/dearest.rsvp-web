import { describe, expect, it } from "vite-plus/test";
import type { Party } from "../api";
import { toBody, toForm } from "./partyForm";

const party: Party = {
  id: "p1",
  address: null,
  guests: [{ id: "g1", name: "John", email: null, phone: "07700 900123" }],
};

describe("toForm", () => {
  it("changes_null_to_empty_text_and_keeps_the_ids", () => {
    const form = toForm(party);
    expect(form.address).toBe("");
    expect(form.guests).toEqual([
      { key: "g1", id: "g1", name: "John", email: "", phone: "07700 900123" },
    ]);
  });
});

describe("toBody", () => {
  it("trims_the_texts_and_changes_blank_values_to_null", () => {
    expect(
      toBody({
        address: "  ",
        guests: [
          { key: "g1", id: "g1", name: " John ", email: " ", phone: "" },
          { key: "new-1", id: null, name: "Amy", email: " a@x.com ", phone: " 07700 900123 " },
        ],
      }),
    ).toEqual({
      address: null,
      guests: [
        { id: "g1", name: "John", email: null, phone: null },
        { id: null, name: "Amy", email: "a@x.com", phone: "07700 900123" },
      ],
    });
  });

  it("an_address_keeps_its_line_breaks", () => {
    expect(toBody({ address: " 1 High Street\nLeeds ", guests: [] }).address).toBe(
      "1 High Street\nLeeds",
    );
  });
});
