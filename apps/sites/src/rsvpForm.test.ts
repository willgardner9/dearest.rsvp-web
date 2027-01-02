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
      stale: false,
    });
  });

  it("does_not_add_a_person_without_a_choice", () => {
    expect(readForm(rsvp, {})).toEqual({
      body: { replies: [], plus_one_names: [] },
      typed: {},
      stale: false,
    });
  });

  it.each(["maybe", "", "YES"])("ignores_a_bad_value: %s", (value) => {
    expect(readForm(rsvp, { "a:ceremony:john": value })).toEqual({
      body: { replies: [], plus_one_names: [] },
      typed: {},
      stale: false,
    });
  });

  it.each([
    ["a removed event", "a:dinner:john"],
    ["a person who is not at the event", "a:ceremony:guest"],
    ["an unknown person", "a:ceremony:stranger"],
    ["the name of an unknown person", "n:stranger"],
    ["the name of a person who is not a plus one", "n:john"],
  ])("reports_a_stale_field_and_does_not_read_it: %s", (_what, field) => {
    expect(readForm(rsvp, { [field]: "yes", "a:ceremony:john": "yes" })).toEqual({
      body: { replies: [reply("ceremony", "john", true)], plus_one_names: [] },
      typed: { "a:ceremony:john": "yes" },
      stale: true,
    });
  });

  it("does_not_report_a_different_field", () => {
    const form = { party: "party", "b:dinner:john": "yes", name: "Sam", "a:ceremony:john": "bad" };

    expect(readForm(rsvp, form).stale).toBe(false);
  });

  it("sends_a_changed_name_without_the_outer_spaces", () => {
    expect(readForm(rsvp, { "n:guest": "  Sam Lee " })).toEqual({
      body: { replies: [], plus_one_names: [{ guest_id: "guest", name: "Sam Lee" }] },
      typed: { "n:guest": "  Sam Lee " },
      stale: false,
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
        typed: {},
        stale: false,
      });
    },
  );

  // `s:` has the name that the form showed. A different person can change the name later.
  it.each([
    ["the couple set a name and the guest left the field blank", "", ""],
    ["the couple changed the name and the guest did not", "Jo B", " Jo B "],
  ])("does_not_read_a_name_that_the_guest_did_not_change: %s", (_what, shown, name) => {
    expect(readForm(rsvp, { "s:guest": shown, "n:guest": name })).toEqual({
      body: { replies: [], plus_one_names: [] },
      typed: {},
      stale: false,
    });
  });

  it("sends_null_if_the_guest_cleared_the_name_that_the_form_showed", () => {
    expect(readForm(rsvp, { "s:guest": "Jo Bloggs", "n:guest": "" })).toEqual({
      body: { replies: [], plus_one_names: [{ guest_id: "guest", name: null }] },
      typed: { "n:guest": "" },
      stale: false,
    });
  });

  it("sends_the_name_that_the_guest_typed", () => {
    expect(readForm(rsvp, { "s:guest": "", "n:guest": " Sam " })).toEqual({
      body: { replies: [], plus_one_names: [{ guest_id: "guest", name: "Sam" }] },
      typed: { "n:guest": " Sam " },
      stale: false,
    });
  });

  it("does_not_send_a_typed_name_that_is_the_name_now", () => {
    const form = { "s:guest": "", "n:guest": "Jo Bloggs" };

    expect(readForm(rsvp, form).body.plus_one_names).toEqual([]);
  });

  it("does_not_report_a_shown_name_of_an_unknown_person", () => {
    expect(readForm(rsvp, { "s:stranger": "Sam" }).stale).toBe(false);
  });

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
