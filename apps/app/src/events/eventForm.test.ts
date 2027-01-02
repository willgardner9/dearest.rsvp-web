import { describe, expect, it } from "vite-plus/test";
import type { WeddingEvent } from "../api";
import {
  deleteQuestion,
  eventFormValues,
  invitedText,
  timeError,
  toEventBody,
  whenText,
} from "./eventForm";

const golf = (invited: number): WeddingEvent => ({
  id: "e1",
  name: "Golf",
  date: null,
  start_time: null,
  place: null,
  note: null,
  time_zone: "Europe/London",
  questions: [],
  guest_ids: Array.from({ length: invited }, (_, i) => `g${i}`),
});

describe("eventForm", () => {
  it("when_text_shows_the_parts_that_the_event_has", () => {
    expect(whenText("2027-06-12", "14:00")).toBe("Sat 12 Jun 14:00");
    expect(whenText("2027-06-12", null)).toBe("Sat 12 Jun");
    expect(whenText(null, "14:00")).toBe("14:00");
    expect(whenText(null, null)).toBe("");
  });

  it("invited_text_gives_the_count", () => {
    expect(invitedText(84)).toBe("84 invited");
  });

  it("delete_question_names_the_invites", () => {
    expect(deleteQuestion(golf(0), 0)).toBe("Delete Golf?");
    expect(deleteQuestion(golf(1), 0)).toBe("Delete Golf and its 1 invite?");
    expect(deleteQuestion(golf(12), 0)).toBe("Delete Golf and its 12 invites?");
  });

  it("delete_question_names_the_replies", () => {
    expect(deleteQuestion(golf(12), 5)).toBe("Delete Golf, its 12 invites and its 5 replies?");
    expect(deleteQuestion(golf(1), 1)).toBe("Delete Golf, its 1 invite and its 1 reply?");
  });

  it("a_new_event_has_the_wedding_date", () => {
    expect(eventFormValues(null, "2027-06-12", "Asia/Tokyo")).toEqual({
      name: "",
      date: "2027-06-12",
      start_time: "",
      place: "",
      note: "",
      time_zone: "Asia/Tokyo",
    });
    expect(eventFormValues(null, null, "UTC").date).toBe("");
  });

  it("an_edit_has_the_values_of_the_event", () => {
    const event = { ...golf(0), start_time: "14:00", place: "Links Club" };
    expect(eventFormValues(event, "2027-06-12", "Asia/Tokyo")).toEqual({
      name: "Golf",
      date: "",
      start_time: "14:00",
      place: "Links Club",
      note: "",
      time_zone: "Europe/London",
    });
  });

  it("a_blank_field_goes_as_null", () => {
    const values = { name: "Golf", date: "", start_time: "", place: " ", note: "" };
    expect(toEventBody({ ...values, time_zone: "Asia/Tokyo" })).toEqual({
      name: "Golf",
      date: null,
      start_time: null,
      place: null,
      note: null,
      time_zone: "Asia/Tokyo",
    });
  });

  // The picker gives no value for a part of a time. The save must not drop it.
  it("a_part_of_a_time_is_an_error", () => {
    expect(timeError("14", "")).toBe("Enter the hours and the minutes.");
    expect(timeError("", "30")).toBe("Enter the hours and the minutes.");
    expect(timeError("14", "00")).toBeNull();
    expect(timeError("", "")).toBeNull();
  });
});
