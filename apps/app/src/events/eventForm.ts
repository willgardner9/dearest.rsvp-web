import type { EventBody, WeddingEvent } from "../api";

// The API has the same limits.
export const NAME_MAX = 100;
export const PLACE_MAX = 200;
export const NOTE_MAX = 1000;

const DATE_PARTS = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  // The date has no time zone. UTC keeps the same day.
  timeZone: "UTC",
});

// `toLocaleDateString` puts a comma after the weekday, so join the parts.
function dayText(date: string): string {
  const parts = DATE_PARTS.formatToParts(new Date(`${date}T00:00:00Z`));
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value;
  return `${part("weekday")} ${part("day")} ${part("month")}`;
}

/** The date and the time of an event, for example `Sat 12 Jun 14:00`. */
export function whenText(date: string | null, time: string | null): string {
  return [date && dayText(date), time].filter(Boolean).join(" ");
}

export const invitedText = (count: number) => `${count} invited`;

export function deleteQuestion(event: WeddingEvent, replyCount: number): string {
  const count = event.guest_ids.length;
  if (count === 0) return `Delete ${event.name}?`;
  const invites = `its ${count} ${count === 1 ? "invite" : "invites"}`;
  if (replyCount === 0) return `Delete ${event.name} and ${invites}?`;
  const replies = `its ${replyCount} ${replyCount === 1 ? "reply" : "replies"}`;
  return `Delete ${event.name}, ${invites} and ${replies}?`;
}

/** The picker gives "" for a part of a time. This check stops a save that would drop it. */
export function timeError(hours: string, minutes: string): string | null {
  return (hours === "") === (minutes === "") ? null : "Enter the hours and the minutes.";
}

/** The values of the form. An input uses "" for no value. */
export type EventValues = {
  name: string;
  date: string;
  start_time: string;
  place: string;
  note: string;
  time_zone: string;
};

export function eventFormValues(
  event: WeddingEvent | null,
  weddingDate: string | null,
  /** The zone of a new event. */
  timeZone: string,
): EventValues {
  return {
    name: event?.name ?? "",
    date: (event ? event.date : weddingDate) ?? "",
    start_time: event?.start_time ?? "",
    place: event?.place ?? "",
    note: event?.note ?? "",
    time_zone: event?.time_zone ?? timeZone,
  };
}

const orNull = (text: string) => (text.trim() === "" ? null : text);

export function toEventBody(values: EventValues): EventBody {
  return {
    name: values.name,
    date: orNull(values.date),
    start_time: orNull(values.start_time),
    place: orNull(values.place),
    note: orNull(values.note),
    time_zone: values.time_zone,
  };
}
