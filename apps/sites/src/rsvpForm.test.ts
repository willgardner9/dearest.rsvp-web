import type { PartyRsvp, RsvpPerson } from "@dearest/blocks";
import { describe, expect, it } from "vite-plus/test";
import { readForm } from "./rsvpForm";

const person = (guestId: string, changes: Partial<RsvpPerson> = {}): RsvpPerson => ({
  guestId,
  name: guestId,
  plusOneOf: null,
  attending: null,
  ...changes,
});
const plusOne = person("guest", { name: "Jo Bloggs", plusOneOf: "john" });

const event = (id: string, people: RsvpPerson[]) => ({
  id,
  name: id,
  date: null,
  startTime: null,
  timeZone: "Europe/London",
  place: null,
  note: null,
  people,
});

const rsvp: PartyRsvp = {
  partyId: "party",
  names: ["john", "priya"],
  events: [
    event("ceremony", [person("john"), person("priya", { attending: true })]),
    event("reception", [person("john"), plusOne]),
  ],
};

const reply = (event_id: string, guest_id: string, attending: boolean) => ({
  event_id,
  guest_id,
  attending,
});

describe("readForm", () => {
  it("reads_yes_and_no", () => {
    const form = { "a:ceremony:john": "yes", "a:reception:john": "no" };

    expect(readForm(rsvp, form)).toEqual({
      body: {
        replies: [reply("ceremony", "john", true), reply("reception", "john", false)],
        plus_one_names: [],
      },
      typed: form,
    });
  });

  it("does_not_add_a_person_without_a_choice", () => {
    expect(readForm(rsvp, {})).toEqual({
      body: { replies: [], plus_one_names: [] },
      typed: {},
    });
  });

  it.each(["maybe", "", "YES"])("ignores_a_bad_value: %s", (value) => {
    expect(readForm(rsvp, { "a:ceremony:john": value })).toEqual({
      body: { replies: [], plus_one_names: [] },
      typed: {},
    });
  });

  it("ignores_a_field_that_the_party_does_not_have", () => {
    const form = {
      "a:dinner:john": "yes",
      "a:ceremony:guest": "yes",
      "a:ceremony:stranger": "yes",
      "n:stranger": "Sam",
      // Only a plus one has a name field.
      "n:john": "Sam",
      party: "party",
    };

    expect(readForm(rsvp, form)).toEqual({
      body: { replies: [], plus_one_names: [] },
      typed: {},
    });
  });

  it("sends_a_changed_name_without_the_outer_spaces", () => {
    expect(readForm(rsvp, { "n:guest": "  Sam Lee " })).toEqual({
      body: { replies: [], plus_one_names: [{ guest_id: "guest", name: "Sam Lee" }] },
      typed: { "n:guest": "  Sam Lee " },
    });
  });

  it.each(["", "   "])("sends_null_for_a_blank_name: '%s'", (name) => {
    expect(readForm(rsvp, { "n:guest": name }).body.plus_one_names).toEqual([
      { guest_id: "guest", name: null },
    ]);
  });

  it.each(["Jo Bloggs", " Jo Bloggs "])(
    "does_not_send_a_name_that_did_not_change: '%s'",
    (name) => {
      expect(readForm(rsvp, { "n:guest": name })).toEqual({
        body: { replies: [], plus_one_names: [] },
        typed: { "n:guest": name },
      });
    },
  );

  it("does_not_send_a_blank_name_for_a_plus_one_without_a_name", () => {
    const unnamed = {
      ...rsvp,
      events: [event("reception", [person("guest", { name: null, plusOneOf: "john" })])],
    };

    expect(readForm(unnamed, { "n:guest": "" }).body.plus_one_names).toEqual([]);
  });

  it("sends_the_name_of_a_plus_one_one_time", () => {
    const twice = { ...rsvp, events: [event("a", [plusOne]), event("b", [plusOne])] };

    expect(readForm(twice, { "n:guest": "Sam" }).body.plus_one_names).toEqual([
      { guest_id: "guest", name: "Sam" },
    ]);
  });
});
