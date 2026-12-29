// Reads typed lines into parties. One line is one party. The API checks the same limits.

export type ParsedGuest = { name: string; email: string | null; phone: string | null };
/** `guests` is empty if `error` is not `null`. `line` starts at 1. */
export type ParsedLine = { line: number; guests: ParsedGuest[]; error: string | null };

export const MAX_PARTIES = 500;
const MAX_GUESTS = 50;
const MAX_NAME_LEN = 100;
const MAX_EMAIL_LEN = 254;
const MAX_PHONE_LEN = 40;
// No phone number has more digits.
const MAX_PHONE_DIGITS = 15;
const MIN_PHONE_DIGITS = 7;

// The same shape that the API accepts. A dot cannot start or end a part, or follow a dot.
// A part of the domain cannot start or end with `-`.
const ATOM = "[a-z0-9!#$%&'*+/=?^_`{|}~-]+";
const LABEL = "[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?";
const EMAIL = new RegExp(`^${ATOM}(\\.${ATOM})*@${LABEL}(\\.${LABEL})+$`);
const MAX_LOCAL_LEN = 64;
const PHONE_RUN = /\+?\(?\d[\d\s().-]*/g;

const ONE_PHONE = "Use one phone number for each guest.";

// The API counts Unicode code points, so count them too.
const length = (text: string) => [...text].length;
const digits = (text: string) => text.replace(/\D/g, "").length;

type Part = { name: string; emails: string[]; phones: string[] };

function readPart(part: string): Part {
  const emails: string[] = [];
  const rest = part
    .replace(/[<>]/g, " ")
    .split(/\s+/)
    .filter((word) => {
      if (!word.includes("@")) return true;
      emails.push(word.toLowerCase());
      return false;
    })
    .join(" ");
  const phones: string[] = [];
  const words = rest.replace(PHONE_RUN, (run) => {
    if (digits(run) < MIN_PHONE_DIGITS) return run;
    phones.push(run.trim());
    return " ";
  });
  return { name: words.split(/\s+/).filter(Boolean).join(" "), emails, phones };
}

/** Give the guests of one line, or the text of the first error. */
function readLine(text: string): ParsedGuest[] | string {
  const guests: ParsedGuest[] = [];
  for (const part of text.split(/[,\t]/)) {
    if (part.trim() === "") continue;
    const { name, emails, phones } = readPart(part);
    if (name !== "") {
      if (length(name) > MAX_NAME_LEN) return "Use 100 characters or fewer for a name.";
      guests.push({ name, email: null, phone: null });
    }
    const guest = guests.at(-1);
    if (!guest) return "Start with a name.";
    for (const email of emails) {
      const tooLong = length(email) > MAX_EMAIL_LEN || email.indexOf("@") > MAX_LOCAL_LEN;
      if (tooLong || !EMAIL.test(email)) {
        return `Check the email "${email}".`;
      }
      if (guest.email !== null) return "Use one email for each guest.";
      guest.email = email;
    }
    for (const phone of phones) {
      if (digits(phone) > MAX_PHONE_DIGITS) return ONE_PHONE;
      if (length(phone) > MAX_PHONE_LEN) return `Check the phone number "${phone}".`;
      if (guest.phone !== null) return ONE_PHONE;
      guest.phone = phone;
    }
  }
  if (guests.length === 0) return "Start with a name.";
  if (guests.length > MAX_GUESTS) return "Use 50 guests or fewer in a party.";
  return guests;
}

const splitLines = (text: string) => text.split(/\r\n|\r|\n/);

/** An empty line has no entry. */
export function parseLines(text: string): ParsedLine[] {
  return splitLines(text).flatMap((line, index): ParsedLine | ParsedLine[] => {
    if (line.trim() === "") return [];
    const result = readLine(line);
    return typeof result === "string"
      ? [{ line: index + 1, guests: [], error: result }]
      : [{ line: index + 1, guests: result, error: null }];
  });
}

export function hasManyLines(text: string): boolean {
  return splitLines(text).filter((line) => line.trim() !== "").length > 1;
}
