import type { WeddingEvent } from "../api";

/** The names for the time zone field. The list of the browser can omit `UTC` and old names. */
export function timeZoneNames(current: string): string[] {
  return [...new Set([...Intl.supportedValuesOf("timeZone"), "UTC", current])].sort();
}

/** A new event gets the zone of the last event that the user added. */
export function defaultTimeZone(events: WeddingEvent[], browser: string): string {
  // The ID is a UUID v7, so the largest ID is the newest event.
  const newest = events.reduce<WeddingEvent | null>(
    (best, event) => (best === null || event.id > best.id ? event : best),
    null,
  );
  return newest?.time_zone ?? browser;
}
