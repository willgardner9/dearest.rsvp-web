// The wedding date is a calendar day. Each function uses UTC, so the time zone of the server
// does not change the day.

const PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const WORDS = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

// Give the text of a real day as `YYYY-MM-DD`, or null.
export function parseWeddingDate(value: unknown): string | null {
  if (typeof value !== "string" || !PATTERN.test(value)) return null;
  const date = new Date(value);
  // JavaScript changes a day such as `2027-02-30` to 2 March. Thus compare the text.
  if (Number.isNaN(date.getTime()) || !date.toISOString().startsWith(value)) return null;
  return value;
}

// Give the day in words, for example "Saturday 12 June 2027". Give only a parsed day.
export function formatWeddingDate(date: string): string {
  const parts = WORDS.formatToParts(new Date(date));
  // Some versions of the locale data put a comma after the weekday. Thus join only the words.
  return parts
    .filter((part) => part.type !== "literal")
    .map((part) => part.value)
    .join(" ");
}
