import { describe, expect, it } from "vite-plus/test";
import type { WeddingEvent } from "../api";
import { defaultTimeZone, timeZoneNames, timeZoneOptions } from "./timeZones";

const event = (id: string, time_zone: string): WeddingEvent => ({
  id,
  name: "Golf",
  date: null,
  start_time: null,
  place: null,
  note: null,
  time_zone,
  guest_ids: [],
  questions: [],
});

describe("timeZones", () => {
  it("a_new_event_gets_the_zone_of_the_last_event", () => {
    // A UUID v7 grows with time, so the largest ID is the last event. The list is by date.
    const events = [event("0199-b", "Asia/Tokyo"), event("0199-a", "Europe/London")];
    expect(defaultTimeZone(events, "America/New_York")).toBe("Asia/Tokyo");
    expect(defaultTimeZone(events.toReversed(), "America/New_York")).toBe("Asia/Tokyo");
  });

  it("the_first_event_gets_the_zone_of_the_browser", () => {
    expect(defaultTimeZone([], "America/New_York")).toBe("America/New_York");
  });

  it("the_list_has_utc_and_the_zone_of_the_event", () => {
    const names = timeZoneNames("Asia/Calcutta");
    expect(names).toContain("UTC");
    expect(names).toContain("Asia/Calcutta");
    expect(new Set(names).size).toBe(names.length);
    expect(names).toEqual([...names].sort());
  });

  // The search of the field reads the label.
  it("a_label_has_spaces_and_the_value_is_the_iana_name", () => {
    expect(timeZoneOptions("UTC")).toContainEqual({
      value: "America/New_York",
      label: "America/New York",
    });
  });
});
