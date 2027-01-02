import type { PartyRsvp, RsvpPerson } from "@dearest/blocks";
import { describe, expect, it } from "vite-plus/test";
import { readForm, readProblems } from "./rsvpForm";

const person = (guestId: string, changes: Partial<RsvpPerson> = {}): RsvpPerson => ({
  guestId,
  name: guestId,
  plusOneOf: null,
  attending: null,
  answers: {},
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
  questions: [],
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
  answers: {},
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
      unchosen: false,
    });
  });

  it("does_not_add_a_person_without_a_choice", () => {
    expect(readForm(rsvp, {})).toEqual({
      body: { replies: [], plus_one_names: [] },
      typed: {},
      stale: false,
      unchosen: false,
    });
  });

  it.each(["maybe", "", "YES"])("ignores_a_bad_value: %s", (value) => {
    expect(readForm(rsvp, { "a:ceremony:john": value })).toEqual({
      body: { replies: [], plus_one_names: [] },
      typed: {},
      stale: false,
      unchosen: false,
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
      unchosen: false,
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
      unchosen: false,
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
        unchosen: false,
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
      unchosen: false,
    });
  });

  it("sends_null_if_the_guest_cleared_the_name_that_the_form_showed", () => {
    expect(readForm(rsvp, { "s:guest": "Jo Bloggs", "n:guest": "" })).toEqual({
      body: { replies: [], plus_one_names: [{ guest_id: "guest", name: null }] },
      typed: { "n:guest": "" },
      stale: false,
      unchosen: false,
    });
  });

  it("sends_the_name_that_the_guest_typed", () => {
    expect(readForm(rsvp, { "s:guest": "", "n:guest": " Sam " })).toEqual({
      body: { replies: [], plus_one_names: [{ guest_id: "guest", name: "Sam" }] },
      typed: { "n:guest": " Sam " },
      stale: false,
      unchosen: false,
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

const question = (id: string, kind: "text" | "choice" = "text") => ({
  id,
  kind,
  label: id,
  required: true,
  options: [],
});
const asked: PartyRsvp = {
  ...rsvp,
  events: [
    {
      ...event("dinner", [person("john"), person("priya")]),
      questions: [question("food"), question("meal", "choice")],
    },
    event("ceremony", [person("john")]),
  ],
};

describe("readForm with questions", () => {
  const answers = { "q:dinner:john:food": " Nuts ", "q:dinner:john:meal": "beef" };

  it("gives_the_answers_of_a_person_who_comes", () => {
    const form = { "a:dinner:john": "yes", ...answers };

    expect(readForm(asked, form)).toEqual({
      body: {
        replies: [{ ...reply("dinner", "john", true), answers: { food: " Nuts ", meal: "beef" } }],
        plus_one_names: [],
      },
      typed: form,
      stale: false,
      unchosen: false,
    });
  });

  it("gives_no_answers_for_a_person_who_does_not_come_and_keeps_them_in_the_form", () => {
    const form = { "a:dinner:john": "no", ...answers };

    const { body, typed, stale } = readForm(asked, form);

    expect(body.replies).toEqual([reply("dinner", "john", false)]);
    expect(typed).toEqual(form);
    expect(stale).toBe(false);
  });

  it("keeps_the_answers_of_a_person_without_a_choice", () => {
    const { body, typed, stale, unchosen } = readForm(asked, answers);

    expect(body.replies).toEqual([]);
    expect(typed).toEqual(answers);
    expect(stale).toBe(false);
    expect(unchosen).toBe(true);
  });

  it("reports_no_missing_choice_for_blank_answers", () => {
    const form = { "q:dinner:john:food": "  ", "q:dinner:john:meal": "" };

    expect(readForm(asked, form).unchosen).toBe(false);
  });

  // A browser always sends a text field and a select, also if they are blank or hidden.
  it.each(["food", "meal"])(
    "is_stale_if_a_person_who_comes_has_no_field_for_a_question: %s",
    (id) => {
      const form: Record<string, string> = { "a:dinner:john": "yes", ...answers };
      delete form[`q:dinner:john:${id}`];

      expect(readForm(asked, form).stale).toBe(true);
    },
  );

  it("is_stale_without_the_field_of_an_optional_question", () => {
    const optional: PartyRsvp = {
      ...rsvp,
      events: [
        {
          ...event("dinner", [person("john")]),
          questions: [{ ...question("diet"), required: false }],
        },
      ],
    };

    expect(readForm(optional, { "a:dinner:john": "yes" }).stale).toBe(true);
  });

  it.each<[string, Record<string, string>]>([
    ["no", { "a:dinner:john": "no" }],
    ["no choice", {}],
    ["a bad value", { "a:dinner:john": "maybe" }],
  ])("is_not_stale_without_the_answer_fields_of_a_person_with %s", (_what, form) => {
    expect(readForm(asked, form).stale).toBe(false);
  });

  it("leaves_out_a_blank_answer_but_keeps_it_in_the_form", () => {
    const form = { "a:dinner:john": "yes", "q:dinner:john:food": "  ", "q:dinner:john:meal": "" };

    const { body, typed } = readForm(asked, form);

    expect(body.replies).toEqual([reply("dinner", "john", true)]);
    expect(typed).toEqual(form);
  });

  it.each([
    ["a removed question", "q:dinner:john:song"],
    ["a removed event", "q:brunch:john:food"],
    ["a person who is not at the event", "q:ceremony:priya:food"],
    ["a question of a different event", "q:ceremony:john:food"],
  ])("reports_a_stale_field_and_does_not_read_it: %s", (_what, field) => {
    const blank = { "q:dinner:john:food": "", "q:dinner:john:meal": "" };
    const form = { "a:dinner:john": "yes", ...blank };

    const { body, typed, stale } = readForm(asked, { [field]: "x", ...form });

    expect(stale).toBe(true);
    expect(body.replies).toEqual([reply("dinner", "john", true)]);
    expect(typed).toEqual(form);
  });
});

describe("readProblems", () => {
  const problem = (questionId: string, code: string) => ({
    eventId: "dinner",
    guestId: "john",
    questionId,
    code,
  });

  it.each([
    ["food", "required", "Enter an answer."],
    ["meal", "required", "Pick one."],
    ["food", "too_long", "Use 500 characters or less."],
    ["meal", "unknown_option", "Pick one."],
    ["food", "a_new_code", "Check this answer."],
    ["food", "constructor", "Check this answer."],
  ])("gives_the_text_of_a_problem: %s %s", (questionId, code, text) => {
    expect(readProblems(asked, [problem(questionId, code)])).toEqual({
      [`q:dinner:john:${questionId}`]: text,
    });
  });
});
