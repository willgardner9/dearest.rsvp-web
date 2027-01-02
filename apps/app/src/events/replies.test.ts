import { describe, expect, it } from "vite-plus/test";
import type { EventReply, Party, WeddingEvent } from "../api";
import { repliesLost, replyRows, replySummary } from "./replies";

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

const event = (guest_ids: string[]): WeddingEvent => ({
  id: "e1",
  name: "Golf",
  date: null,
  start_time: null,
  place: null,
  note: null,
  time_zone: "UTC",
  questions: [],
  guest_ids,
});

const reply = (guest_id: string, attending: boolean): EventReply => ({
  guest_id,
  attending,
  updated_at: "2027-01-02T10:00:00Z",
  answers: {},
});

describe("replies", () => {
  it("rows_hold_only_invited_people_in_the_order_of_the_guest_list", () => {
    const rows = replyRows([party], event(["g", "p", "h"]), [reply("g", false), reply("h", true)]);
    expect(rows).toEqual([
      { guestId: "h", name: "Hana", detail: "Smiths", attending: true },
      { guestId: "p", name: "TBC guest", detail: "Guest of Hana", attending: null },
      { guestId: "g", name: "Gil", detail: "Smiths", attending: false },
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
});
