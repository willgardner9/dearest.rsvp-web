// Reads typed lines into parties. One line is one party. The API checks the same limits.

type Contact = { email: string | null; phone: string | null; tags: string[] };
export type ParsedPlusOne = Contact & { name: null };
export type ParsedGuest = Contact & { name: string; plus_ones: ParsedPlusOne[] };
/** `guests` is empty if `error` is not `null`. `line` starts at 1. */
export type ParsedLine = {
  line: number;
  name: string | null;
  tags: string[];
  guests: ParsedGuest[];
  error: string | null;
};
type Party = Pick<ParsedLine, "name" | "tags" | "guests">;

export const MAX_PARTIES = 500;
const MAX_GUESTS = 50;
const MAX_NAME_LEN = 100;
const MAX_EMAIL_LEN = 254;
const MAX_PHONE_LEN = 40;
const MAX_TAG_LEN = 40;
const MAX_TAGS = 10;
// No phone number has more digits.
const MAX_PHONE_DIGITS = 15;
export const MIN_PHONE_DIGITS = 7;

// The same shape that the API accepts. A dot cannot start or end a part, or follow a dot.
// A part of the domain cannot start or end with `-`.
const ATOM = "[a-z0-9!#$%&'*+/=?^_`{|}~-]+";
const LABEL = "[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?";
const EMAIL = new RegExp(`^${ATOM}(\\.${ATOM})*@${LABEL}(\\.${LABEL})+$`);
const MAX_LOCAL_LEN = 64;
export const PHONE_RUN = /\+?\(?\d[\d\s().-]*/g;
// A longer number after `+` is a phone number.
const PLUS = new RegExp(`^\\+(\\d{1,${MIN_PHONE_DIGITS - 1}})$`);

const ONE_PHONE = "Use one phone number for each guest.";
const TOO_MANY_GUESTS = `Use ${MAX_GUESTS} guests or fewer in a party.`;

// The API counts Unicode code points, so count them too.
const length = (text: string) => [...text].length;
export const digits = (text: string) => text.replace(/\D/g, "").length;
const wordsOf = (text: string) => text.split(/\s+/).filter(Boolean);

/** Take the `#` words out of a text. Give the text of an error for a bad tag. */
function readTags(text: string): { words: string[]; tags: string[] } | string {
  const words: string[] = [];
  const tags: string[] = [];
  for (const word of wordsOf(text)) {
    if (!word.startsWith("#")) {
      words.push(word);
      continue;
    }
    const tag = word.slice(1).toLowerCase();
    if (tag === "" || tag.includes("#")) return `Check the tag "${word}".`;
    if (length(tag) > MAX_TAG_LEN) return `Use ${MAX_TAG_LEN} characters or fewer for a tag.`;
    tags.push(tag);
  }
  return { words, tags };
}

/** Add tags without a duplicate. Give the text of an error if there are too many. */
function addTags(target: { tags: string[] }, tags: string[]): string | null {
  target.tags = [...new Set([...target.tags, ...tags])];
  return target.tags.length > MAX_TAGS ? `Use ${MAX_TAGS} tags or fewer.` : null;
}

type Part = { name: string; emails: string[]; phones: string[] };

function readPart(words: string[]): Part {
  const emails: string[] = [];
  const rest = words
    .join(" ")
    .replace(/[<>]/g, " ")
    .split(/\s+/)
    .filter((word) => {
      if (!word.includes("@")) return true;
      emails.push(word.toLowerCase());
      return false;
    })
    .join(" ");
  const phones: string[] = [];
  const name = rest.replace(PHONE_RUN, (run) => {
    if (digits(run) < MIN_PHONE_DIGITS) return run;
    phones.push(run.trim());
    return " ";
  });
  return { name: wordsOf(name).join(" "), emails, phones };
}

function addContacts(guest: Contact, { emails, phones }: Part): string | null {
  for (const email of emails) {
    const tooLong = length(email) > MAX_EMAIL_LEN || email.indexOf("@") > MAX_LOCAL_LEN;
    if (tooLong || !EMAIL.test(email)) return `Check the email "${email}".`;
    if (guest.email !== null) return "Use one email for each guest.";
    guest.email = email;
  }
  for (const phone of phones) {
    if (digits(phone) > MAX_PHONE_DIGITS) return ONE_PHONE;
    if (length(phone) > MAX_PHONE_LEN) return `Check the phone number "${phone}".`;
    if (guest.phone !== null) return ONE_PHONE;
    guest.phone = phone;
  }
  return null;
}

const newContact = (): Contact => ({ email: null, phone: null, tags: [] });

/** Give the guests of the text, or the text of the first error. */
function readGuests(text: string): ParsedGuest[] | string {
  const guests: ParsedGuest[] = [];
  let count = 0;
  // The guest that gets the next contact details. `null` after two or more plus ones.
  let target: ParsedGuest | ParsedPlusOne | null = null;
  for (const part of text.split(/[,\t]/)) {
    if (part.trim() === "") continue;
    const read = readTags(part);
    if (typeof read === "string") return read;
    const { words, tags } = read;
    const plus = words.length === 1 ? PLUS.exec(words[0]) : null;
    if (plus) {
      const number = Number(plus[1]);
      const host = guests.at(-1);
      if (!host) return `Put ${words[0]} after a name.`;
      if (number === 0) return "Use +1 or more.";
      count += number;
      if (count > MAX_GUESTS) return TOO_MANY_GUESTS;
      for (let i = 0; i < number; i++) {
        const plusOne: ParsedPlusOne = { name: null, ...newContact() };
        const error = addTags(plusOne, tags);
        if (error) return error;
        host.plus_ones.push(plusOne);
        target = number === 1 ? plusOne : null;
      }
      continue;
    }

    const found = readPart(words);
    const mark = wordsOf(found.name).find((word) => PLUS.test(word));
    if (mark) return `Put a comma before ${mark}.`;
    if (found.name !== "") {
      if (length(found.name) > MAX_NAME_LEN) return "Use 100 characters or fewer for a name.";
      if (++count > MAX_GUESTS) return TOO_MANY_GUESTS;
      target = { name: found.name, ...newContact(), plus_ones: [] };
      guests.push(target);
    }
    if (!target) {
      return guests.length === 0 ? "Start with a name." : "Add contact details after +1 only.";
    }
    const error = addContacts(target, found) ?? addTags(target, tags);
    if (error) return error;
  }
  return guests.length === 0 ? "Start with a name." : guests;
}

/** Give the party of one line, or the text of the first error. */
function readLine(text: string): Party | string {
  // The text before the first `:` is the party part.
  const colon = text.indexOf(":");
  const party: Party = { name: null, tags: [], guests: [] };
  if (colon >= 0) {
    const read = readTags(text.slice(0, colon));
    if (typeof read === "string") return read;
    // A comma or a tab between words shows that guests are before the colon.
    if (/[,\t]/.test(text.slice(0, colon).trim())) {
      return "Put only the party name and tags before the colon.";
    }
    const name = read.words.join(" ");
    if (length(name) > MAX_NAME_LEN) return "Use 100 characters or fewer for a party name.";
    party.name = name || null;
    const error = addTags(party, read.tags);
    if (error) return error;
  }
  const guests = readGuests(text.slice(colon + 1));
  if (typeof guests === "string") return guests;
  return { ...party, guests };
}

const splitLines = (text: string) => text.split(/\r\n|\r|\n/);

/** An empty line has no entry. */
export function parseLines(text: string): ParsedLine[] {
  return splitLines(text).flatMap((line, index): ParsedLine | ParsedLine[] => {
    if (line.trim() === "") return [];
    const result = readLine(line);
    return typeof result === "string"
      ? [{ line: index + 1, name: null, tags: [], guests: [], error: result }]
      : [{ line: index + 1, ...result, error: null }];
  });
}
