import { describe, expect, it } from "vite-plus/test";
import {
  MAX_PARTIES,
  parseLines,
  type ParsedGuest,
  type ParsedLine,
  type ParsedPlusOne,
} from "./parseParties";

const plusOne = (values: Partial<ParsedPlusOne> = {}): ParsedPlusOne => ({
  name: null,
  email: null,
  phone: null,
  tags: [],
  ...values,
});

const guest = (
  name: string,
  email: string | null = null,
  phone: string | null = null,
  values: Partial<ParsedGuest> = {},
): ParsedGuest => ({ name, email, phone, tags: [], plus_ones: [], ...values });

const line = (number: number, guests: ParsedGuest[], values: Partial<ParsedLine> = {}) => ({
  line: number,
  name: null,
  tags: [],
  guests,
  error: null,
  ...values,
});

const guestsOf = (text: string) => parseLines(text).map((line) => line.guests);
const errorOf = (text: string) => parseLines(text)[0]?.error;

describe("parseLines", () => {
  it("contact_details_stay_with_their_guest", () => {
    expect(guestsOf("John Smith john@x.com, Amanda Smith 07700 900123")).toEqual([
      [guest("John Smith", "john@x.com"), guest("Amanda Smith", null, "07700 900123")],
    ]);
  });

  it("parts_without_a_name_belong_to_the_guest_before", () => {
    expect(guestsOf("John Smith, john@x.com, +44 (0)7700 900123, Amanda")).toEqual([
      [guest("John Smith", "john@x.com", "+44 (0)7700 900123"), guest("Amanda")],
    ]);
  });

  it("a_tab_separates_parts", () => {
    expect(guestsOf("John Smith\tjohn@x.com")).toEqual([[guest("John Smith", "john@x.com")]]);
  });

  it("angle_brackets_around_an_email_go_away_and_the_email_is_lower_case", () => {
    expect(guestsOf("John Smith<John@X.com>")).toEqual([[guest("John Smith", "john@x.com")]]);
  });

  it("digits_in_an_email_are_not_a_phone_number", () => {
    expect(guestsOf("Amy amy19901225@x.com")).toEqual([[guest("Amy", "amy19901225@x.com")]]);
  });

  it("an_ampersand_does_not_split_guests", () => {
    expect(guestsOf("John & Amanda Smith")).toEqual([[guest("John & Amanda Smith")]]);
  });

  it("a_short_number_is_part_of_the_name", () => {
    expect(guestsOf("Table 12")).toEqual([[guest("Table 12")]]);
  });

  it("spaces_and_empty_parts_go_away", () => {
    expect(guestsOf("  Zoë   O'Neil ,, ")).toEqual([[guest("Zoë O'Neil")]]);
  });

  it("empty_lines_have_no_entry_but_count", () => {
    expect(parseLines("A\r\n\r\nB")).toEqual([line(1, [guest("A")]), line(3, [guest("B")])]);
  });

  it("no_text_gives_no_lines", () => {
    expect(parseLines("")).toEqual([]);
    expect(parseLines(" \n ")).toEqual([]);
  });

  it.each([
    ["john@x.com", "Start with a name."],
    [",", "Start with a name."],
    ["John john@x", 'Check the email "john@x".'],
    ["John a@x.com b@x.com", "Use one email for each guest."],
    ["Jo 07700900123 07700900456", "Use one phone number for each guest."],
    ["Jo, 07700900123, 07700900456", "Use one phone number for each guest."],
    [`Jo +1${" 2".repeat(20)}`, "Use one phone number for each guest."],
    [`Jo 1${"-".repeat(40)}234567`, `Check the phone number "1${"-".repeat(40)}234567".`],
    ["a".repeat(101), "Use 100 characters or fewer for a name."],
    [Array(51).fill("A").join(","), "Use 50 guests or fewer in a party."],
  ])("line_%s_gives_an_error", (text, error) => {
    expect(parseLines(text)).toEqual([line(1, [], { error })]);
  });

  // The API rejects these, so the preview must show the line.
  it.each([
    "john..smith@x.com",
    "john.@x.com",
    ".john@x.com",
    "john@-x.com",
    "john@x-.com",
    `${"a".repeat(65)}@x.com`,
    `john@${"a".repeat(64)}.com`,
  ])("the_email_%s_gives_an_error", (email) => {
    expect(errorOf(`John ${email}`)).toBe(`Check the email "${email}".`);
  });

  it("usual_emails_are_allowed", () => {
    for (const email of ["j.o+n_1@my-mail.co.uk", `${"a".repeat(64)}@x.com`]) {
      expect(errorOf(`John ${email}`)).toBeNull();
    }
  });

  it("limits_are_allowed", () => {
    expect(errorOf("a".repeat(100))).toBeNull();
    expect(errorOf(Array(50).fill("A").join(","))).toBeNull();
    expect(MAX_PARTIES).toBe(500);
  });
});

describe("party names, tags and plus ones", () => {
  const tagged = (name: string, tags: string[]) => guest(name, null, null, { tags });
  const bringing = (name: string, ...plus_ones: ParsedPlusOne[]) =>
    guest(name, null, null, { plus_ones });

  it("a_party_part_gives_name_and_tags", () => {
    expect(parseLines("The Smiths #Family: John #vegan")).toEqual([
      line(1, [tagged("John", ["vegan"])], { name: "The Smiths", tags: ["family"] }),
    ]);
  });

  it("a_party_part_can_hold_only_tags", () => {
    expect(parseLines("#family: John")).toEqual([line(1, [guest("John")], { tags: ["family"] })]);
  });

  it("a_number_adds_plus_ones", () => {
    const child = plusOne({ tags: ["child"] });
    expect(guestsOf("John, +1, Amanda, +2 #child")).toEqual([
      [bringing("John", plusOne()), bringing("Amanda", child, child)],
    ]);
  });

  it("plus_parts_add_up", () => {
    expect(guestsOf("John, +1, +1")).toEqual([[bringing("John", plusOne(), plusOne())]]);
  });

  it("details_after_plus_one_belong_to_it", () => {
    expect(guestsOf("John, +1, a@x.com, 07700 900123")).toEqual([
      [bringing("John", plusOne({ email: "a@x.com", phone: "07700 900123" }))],
    ]);
  });

  it.each(["+1 415 555 0100", "+447700900123", "+1234567"])(
    "the_part_%s_is_a_phone_number",
    (phone) => {
      expect(guestsOf(`John, ${phone}`)).toEqual([[guest("John", null, phone)]]);
    },
  );

  it("a_plus_one_can_follow_a_phone_number_and_a_comma", () => {
    expect(guestsOf("John 07700900123, +1")).toEqual([
      [guest("John", null, "07700900123", { plus_ones: [plusOne()] })],
    ]);
  });

  it("a_hash_in_a_word_stays_in_the_name", () => {
    expect(guestsOf("John#family, Flat#2")).toEqual([[guest("John#family"), guest("Flat#2")]]);
  });

  it("a_spreadsheet_row_keeps_the_party_name", () => {
    expect(parseLines("The Smiths:\tJohn\t+2")).toEqual([
      line(1, [bringing("John", plusOne(), plusOne())], { name: "The Smiths" }),
    ]);
  });

  it("duplicate_tags_go_away", () => {
    expect(guestsOf("John #a #A, #a")).toEqual([[tagged("John", ["a"])]]);
  });

  it("fifty_guests_with_plus_ones_are_allowed", () => {
    expect(errorOf("John, +49")).toBeNull();
    expect(errorOf(`${"a".repeat(100)}: John #${"b".repeat(40)}`)).toBeNull();
  });

  it.each([
    ["+1, John", "Put +1 after a name."],
    ["John, Amanda, note: vegan", "Put only the party name and tags before the colon."],
    ["John\tAmanda\tnote: vegan", "Put only the party name and tags before the colon."],
    ["John +2", "Put a comma before +2."],
    ["John, +0", "Use +1 or more."],
    ["John, +2, a@x.com", "Add contact details after +1 only."],
    ["John, +2, #a", "Add contact details after +1 only."],
    ["The Smiths:", "Start with a name."],
    ["John #", 'Check the tag "#".'],
    ["John #a#b", 'Check the tag "#a#b".'],
    [`John #${"a".repeat(41)}`, "Use 40 characters or fewer for a tag."],
    ["John #a #b #c #d #e #f #g #h #i #j #k", "Use 10 tags or fewer."],
    [`${"a".repeat(101)}: John`, "Use 100 characters or fewer for a party name."],
    ["John, +50", "Use 50 guests or fewer in a party."],
    ["John, +999999", "Use 50 guests or fewer in a party."],
  ])("line_%s_gives_an_error", (text, error) => {
    expect(parseLines(text)).toEqual([line(1, [], { error })]);
  });
});
