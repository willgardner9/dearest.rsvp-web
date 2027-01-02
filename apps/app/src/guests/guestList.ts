import type { Party } from "../api";

/** A saved party or a typed party. */
type Shape = { name: string | null; guests: { name: string; plus_ones: unknown[] }[] };

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export const guestCountText = (count: number) => plural(count, "guest", "guests");
export const partyCountText = (count: number) => plural(count, "party", "parties");

const plusOneCount = (party: Shape) =>
  party.guests.reduce((sum, guest) => sum + guest.plus_ones.length, 0);

/** The guests and the plus ones of a party. */
export const guestsIn = (party: Shape) => party.guests.length + plusOneCount(party);

export function countText(parties: Party[]): string {
  const guests = parties.reduce((sum, party) => sum + guestsIn(party), 0);
  return `${guestCountText(guests)} in ${partyCountText(parties.length)}`;
}

export function partyTitle(party: Shape): string {
  if (party.name !== null) return party.name;
  const names = party.guests.map((guest) => guest.name).join(", ");
  const extra = plusOneCount(party);
  return extra === 0 ? names : `${names} +${extra}`;
}

/** A flat party is one row, without a header. */
export const isFlat = (party: Shape) => party.name === null && guestsIn(party) === 1;

const PHONE_CHARS = /^[\d\s+().-]+$/;
const digits = (text: string) => text.replace(/\D/g, "");

const peopleOf = (party: Party) => party.guests.flatMap((guest) => [guest, ...guest.plus_ones]);

const hasTag = (party: Party, text: string) =>
  [party, ...peopleOf(party)].some(({ tags }) => tags.some((tag) => tag.includes(text)));

/** The parties that match the query. Each party stays full. `#` looks at tags only. */
export function searchParties(parties: Party[], query: string): Party[] {
  const text = query.trim().toLowerCase();
  if (text === "") return parties;
  if (text.startsWith("#")) return parties.filter((party) => hasTag(party, text.slice(1)));
  // Compare the digits only for a query that looks like a phone number.
  const number = PHONE_CHARS.test(text) ? digits(text) : "";
  return parties.filter(
    (party) =>
      party.name?.toLowerCase().includes(text) ||
      hasTag(party, text) ||
      peopleOf(party).some(
        ({ name, email, phone }) =>
          name?.toLowerCase().includes(text) ||
          email?.toLowerCase().includes(text) ||
          (number.length >= 3 && digits(phone ?? "").includes(number)),
      ),
  );
}

/**
 * The parties of the selected tag that match the query, and the party in edit, so a search
 * cannot remove its typed text.
 */
export function shownParties(
  all: Party[],
  query: string,
  editingPartyId: string | null,
  tag: string | null = null,
): Party[] {
  const tagged = tag === null ? all : all.filter((party) => tagsOf([party]).includes(tag));
  const found = new Set(searchParties(tagged, query).map((party) => party.id));
  return all.filter((party) => found.has(party.id) || party.id === editingPartyId);
}

const listText = (items: string[]) =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

/** The question before a remove. It gives each person that goes. */
export function removeQuestion(party: Party, guestId: string): string {
  const host = party.guests.find((guest) => guest.id === guestId);
  if (!host) {
    const plusOne = party.guests.flatMap((guest) => guest.plus_ones).find((p) => p.id === guestId);
    return `Remove ${plusOne?.name ?? "the TBC guest"}?`;
  }
  const names = [host.name, ...host.plus_ones.flatMap(({ name }) => (name === null ? [] : [name]))];
  const unknown = host.plus_ones.filter(({ name }) => name === null).length;
  if (unknown > 0) names.push(plural(unknown, "TBC guest", "TBC guests"));
  return `Remove ${listText(names)}?`;
}

/** Each tag of the list one time, in alphabetical order. */
export function tagsOf(parties: Party[]): string[] {
  const tags = parties.flatMap((party) => [party, ...peopleOf(party)].flatMap((item) => item.tags));
  return [...new Set(tags)].sort();
}

/** The colours of the tags. Red is not here, because it is for destructive actions. */
export const TAG_COLORS = ["wine", "blue", "teal", "orange", "violet", "lime", "cyan", "grape"];

/**
 * Each tag one time, in the order of its first use in the list. A new tag of a new party
 * comes last, so it does not change the colours of the other tags.
 */
export function tagOrder(parties: Party[]): string[] {
  const tags = parties.flatMap((party) => [party, ...peopleOf(party)].flatMap((item) => item.tags));
  return [...new Set(tags.map((tag) => tag.toLowerCase()))];
}

/** The colour of a tag. A tag that is not saved yet gets the colour after the last one. */
export function tagColor(tag: string, order: string[]): string {
  const index = order.findIndex((name) => name.toLowerCase() === tag.toLowerCase());
  return TAG_COLORS[(index < 0 ? order.length : index) % TAG_COLORS.length];
}

/** The row in edit, or `null` if a new load of the list removed its party or guest. */
export function liveEdit<T extends { partyId: string; row: string }>(
  parties: Party[],
  edit: T | null,
): T | null {
  const party = parties.find(({ id }) => id === edit?.partyId);
  if (!edit || !party) return null;
  // `tags:` before a row is an edit of the tags of that row only.
  const row = edit.row.replace(/^tags:/, "");
  if (["new", "flat", "party"].includes(row)) return edit;
  return peopleOf(party).some(({ id }) => id === row) ? edit : null;
}
