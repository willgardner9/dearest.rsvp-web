// The types, the field names and the text of the RSVP form. The guest site also uses them.

export type RsvpPerson = {
  guestId: string;
  name: string | null;
  /** The name of the host, for a plus one. */
  plusOneOf: string | null;
  /** `null` is a person without a reply. */
  attending: boolean | null;
  /** The saved answers, by the ID of the question. */
  answers: Record<string, string>;
};

/** A question to each guest who comes. */
export type RsvpQuestion = {
  id: string;
  kind: "text" | "choice";
  label: string;
  required: boolean;
  /** The options of a `choice` question. A `text` question has none. */
  options: { id: string; label: string }[];
};

export type RsvpEvent = {
  id: string;
  name: string;
  date: string | null;
  startTime: string | null;
  timeZone: string;
  place: string | null;
  note: string | null;
  questions: RsvpQuestion[];
  people: RsvpPerson[];
};

export type PartyRsvp = { partyId: string; names: string[]; events: RsvpEvent[] };

/** The text of an error, by field name. */
export type RsvpErrors = Record<string, string>;

export type RsvpView =
  | { kind: "find"; name?: string; notFound?: boolean }
  | { kind: "pick"; parties: { id: string; names: string[] }[] }
  | {
      kind: "form";
      rsvp: PartyRsvp;
      /** What the guest typed, by field name. It wins over the saved reply. */
      typed?: Record<string, string>;
      errors?: RsvpErrors;
      notice?: "saved" | "changed" | "failed" | "empty" | "check";
    };

/** The URL of each form. */
export type RsvpActions = { find: string; pick: string; forget: string; save: string };

/** The field for the reply of one person to one event. Its value is "yes" or "no". */
export const attendField = (eventId: string, guestId: string) => `a:${eventId}:${guestId}`;

/** The field for the answer of one person to one question of an event. */
export const answerField = (eventId: string, guestId: string, questionId: string) =>
  `q:${eventId}:${guestId}:${questionId}`;

/** The field for the name of a plus one. */
export const nameField = (guestId: string) => `n:${guestId}`;

/** The hidden field with the name of a plus one that the form showed. */
export const shownNameField = (guestId: string) => `s:${guestId}`;

/** For example `John Smith, Priya Patel and Sam Lee`. */
export function namesText(names: string[]): string {
  if (names.length < 2) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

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

/** The date, the time and the place of an event, for example `Sat 12 Jun · 14:00 · St Mary's`. */
export function eventLine(event: RsvpEvent): string {
  return [event.date && dayText(event.date), event.startTime, event.place]
    .filter(Boolean)
    .join(" · ");
}

const john = { guestId: "john", name: "John Smith", plusOneOf: null, attending: null, answers: {} };
const priya = {
  guestId: "priya",
  name: "Priya Patel",
  plusOneOf: null,
  attending: null,
  answers: {},
};
const guest = {
  guestId: "guest",
  name: null,
  plusOneOf: "John Smith",
  attending: null,
  answers: {},
};

/** The form that the preview in the builder shows. */
export const EXAMPLE_RSVP: PartyRsvp = {
  partyId: "example",
  names: ["John Smith", "Priya Patel"],
  events: [
    {
      id: "ceremony",
      name: "Ceremony",
      date: "2027-06-12",
      startTime: "14:00",
      timeZone: "Europe/London",
      place: "St Mary's",
      note: null,
      questions: [],
      people: [john, priya],
    },
    {
      id: "reception",
      name: "Reception",
      date: "2027-06-12",
      startTime: "17:00",
      timeZone: "Europe/London",
      place: "The Barn",
      note: null,
      questions: [
        {
          id: "meal",
          kind: "choice",
          label: "Your meal",
          required: true,
          options: [
            { id: "beef", label: "Beef" },
            { id: "fish", label: "Fish" },
          ],
        },
        { id: "food", kind: "text", label: "Food you cannot eat", required: false, options: [] },
      ],
      // The questions show only for a person who comes.
      people: [{ ...john, attending: true }, guest],
    },
  ],
};
