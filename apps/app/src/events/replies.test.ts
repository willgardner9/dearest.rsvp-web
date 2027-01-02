import { describe, expect, it } from "vite-plus/test";
import type { EventQuestion, EventReply, Party, WeddingEvent } from "../api";
import { choiceTotals, invitedReplies, repliesLost, replyRows, replySummary } from "./replies";

const person = <Name extends string | null>(id: string, name: Name) => ({
  id,
  name,
  email: null,
  phone: null,
  tags: [],
});

// A party with host `h` (plus one `p`, with no name) and guest `g`.
const party: Party = {
  id: "party",
  name: "Smiths",
  tags: [],
  address: null,
  invite_token: "token",
  guests: [
    { ...person("h", "Hana"), plus_ones: [person("p", null)] },
    { ...person("g", "Gil"), plus_ones: [] },
  ],
};

const event = (guest_ids: string[], questions: EventQuestion[] = []): WeddingEvent => ({
  id: "e1",
  name: "Golf",
  date: null,
  start_time: null,
  place: null,
  note: null,
  time_zone: "UTC",
  questions,
  guest_ids,
});

const reply = (
  guest_id: string,
  attending: boolean,
  answers: EventReply["answers"] = {},
): EventReply => ({
  guest_id,
  attending,
  updated_at: "2027-01-02T10:00:00Z",
  answers,
});

const meal: EventQuestion = {
  id: "meal",
  kind: "choice",
  label: "Meal",
  required: true,
  options: [
    { id: "beef", label: "Beef" },
    { id: "fish", label: "Fish" },
    { id: "vegan", label: "Vegan" },
  ],
};

const allergies: EventQuestion = {
  id: "allergies",
  kind: "text",
  label: "Allergies",
  required: false,
  options: [],
};

describe("replies", () => {
  it("rows_hold_only_invited_people_in_the_order_of_the_guest_list", () => {
    const rows = replyRows([party], event(["g", "p", "h"]), [reply("g", false), reply("h", true)]);
    expect(rows).toEqual([
      { guestId: "h", name: "Hana", detail: "Smiths", attending: true, answers: [] },
      { guestId: "p", name: "TBC guest", detail: "Guest of Hana", attending: null, answers: [] },
      { guestId: "g", name: "Gil", detail: "Smiths", attending: false, answers: [] },
    ]);
    expect(replyRows([party], event(["g"]), [reply("h", true)]).map((r) => r.guestId)).toEqual([
      "g",
    ]);
  });

  it("summary_counts_each_answer", () => {
    const rows = replyRows([party], event(["h", "p", "g"]), [reply("h", true), reply("g", false)]);
    expect(replySummary(rows)).toBe("1 coming · 1 not coming · 1 no reply");
  });

  it("summary_of_an_empty_event_has_zeros", () => {
    expect(replySummary([])).toBe("0 coming · 0 not coming · 0 no reply");
  });

  it("lost_replies_are_the_replies_of_the_removed_people", () => {
    const replies = [reply("h", true), reply("g", false)];
    expect(repliesLost(replies, ["h", "p"])).toBe(1);
    expect(repliesLost(replies, ["h", "g"])).toBe(2);
    expect(repliesLost(replies, ["p"])).toBe(0);
  });

  it("rows_hold_one_answer_for_each_question_in_the_order_of_the_questions", () => {
    const rows = replyRows([party], event(["h", "p"], [meal, allergies]), [
      reply("h", true, { allergies: "<b>nuts</b>", meal: "fish" }),
      reply("p", true, { meal: "beef" }),
    ]);
    expect(rows.map((row) => row.answers)).toEqual([
      ["Fish", "<b>nuts</b>"],
      ["Beef", ""],
    ]);
  });

  it("a_person_who_does_not_come_or_has_no_reply_has_no_answers", () => {
    const rows = replyRows([party], event(["h", "p"], [meal, allergies]), [
      reply("h", false, { meal: "fish", allergies: "nuts" }),
    ]);
    expect(rows.map((row) => row.answers)).toEqual([
      ["", ""],
      ["", ""],
    ]);
  });

  it("an_answer_to_an_option_or_question_that_is_gone_is_no_answer", () => {
    const replies = [reply("h", true, { meal: "lamb", song: "Yes" })];
    expect(replyRows([party], event(["h"], [meal]), replies)[0].answers).toEqual([""]);
    expect(choiceTotals([meal], replies)).toEqual([
      { label: "Meal", text: "Beef 0 · Fish 0 · Vegan 0 · No answer 1" },
    ]);
  });

  it("totals_count_each_option_and_the_people_who_come_with_no_answer", () => {
    const replies = [
      reply("a", true, { meal: "beef" }),
      reply("b", true, { meal: "beef" }),
      reply("c", true, { meal: "fish" }),
      reply("d", true),
      // A person who does not come does not count.
      reply("e", false),
      reply("f", false, { meal: "vegan" }),
    ];
    expect(choiceTotals([allergies, meal], replies)).toEqual([
      { label: "Meal", text: "Beef 2 · Fish 1 · Vegan 0 · No answer 1" },
    ]);
  });

  it("totals_do_not_show_no_answer_at_zero", () => {
    expect(choiceTotals([meal], [reply("h", true, { meal: "vegan" })])).toEqual([
      { label: "Meal", text: "Beef 0 · Fish 0 · Vegan 1" },
    ]);
    expect(choiceTotals([meal], [])).toEqual([
      { label: "Meal", text: "Beef 0 · Fish 0 · Vegan 0" },
    ]);
    expect(choiceTotals([allergies], [reply("h", true)])).toEqual([]);
  });

  it("totals_use_only_the_replies_of_the_people_in_the_table", () => {
    const replies = [reply("h", true, { meal: "beef" }), reply("gone", true, { meal: "fish" })];
    const rows = replyRows([party], event(["h", "gone"], [meal]), replies);
    expect(invitedReplies(rows, replies)).toEqual([replies[0]]);
  });
});
