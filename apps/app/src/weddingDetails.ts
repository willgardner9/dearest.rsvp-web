// The API has the same limits for the name and the date of a wedding.
const NAME_MAX = 200;
const YEAR_MIN = 2000;
const YEAR_MAX = 2100;

export function weddingNameError(text: string): string | null {
  const name = text.trim();
  if (!name) return "Enter a wedding name.";
  // The API counts code points, not UTF-16 units.
  if ([...name].length > NAME_MAX) return `Use ${NAME_MAX} characters or less.`;
  return null;
}

// The text is a calendar day (`YYYY-MM-DD`) or "" for no date.
export function weddingDateError(text: string): string | null {
  if (!text) return null;
  const year = Number(text.split("-")[0]);
  if (year < YEAR_MIN || year > YEAR_MAX) return `Enter a year from ${YEAR_MIN} to ${YEAR_MAX}.`;
  return null;
}
