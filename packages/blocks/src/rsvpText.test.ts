import { describe, expect, it } from "vite-plus/test";
import { attendField, eventLine, nameField, namesText, type RsvpEvent } from "./rsvpText";

const event: RsvpEvent = {
  id: "e1",
  name: "Ceremony",
  date: "2027-06-12",
  startTime: "14:00",
  timeZone: "Europe/London",
  place: "St Mary's",
  note: null,
  questions: [],
  people: [],
};

describe("eventLine", () => {
  it("shows_the_date_the_time_and_the_place", () => {
    expect(eventLine(event)).toBe("Sat 12 Jun · 14:00 · St Mary's");
  });

  it("leaves_out_the_parts_that_are_not_there", () => {
    expect(eventLine({ ...event, startTime: null })).toBe("Sat 12 Jun · St Mary's");
    expect(eventLine({ ...event, date: null, place: null })).toBe("14:00");
    expect(eventLine({ ...event, date: null, startTime: null, place: null })).toBe("");
  });
});

describe("namesText", () => {
  it.each([
    [["John Smith"], "John Smith"],
    [["John Smith", "Priya Patel"], "John Smith and Priya Patel"],
    [["John Smith", "Priya Patel", "Sam Lee"], "John Smith, Priya Patel and Sam Lee"],
  ])("joins_the_names: %j", (names, expected) => expect(namesText(names)).toBe(expected));
});

describe("field names", () => {
  it("has_the_ids_in_the_name", () => {
    expect(attendField("e1", "g1")).toBe("a:e1:g1");
    expect(nameField("g1")).toBe("n:g1");
  });
});
