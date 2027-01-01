import type { Party } from "../api";

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export const guestCountText = (count: number) => plural(count, "guest", "guests");
export const partyCountText = (count: number) => plural(count, "party", "parties");

const plusOneCount = (party: Party) =>
  party.guests.reduce((sum, guest) => sum + guest.plus_ones.length, 0);

/** The guests and the plus ones of a party. */
export const guestsIn = (party: Party) => party.guests.length + plusOneCount(party);

export function countText(parties: Party[]): string {
  const guests = parties.reduce((sum, party) => sum + guestsIn(party), 0);
  return `${guestCountText(guests)} in ${partyCountText(parties.length)}`;
}

export function partyTitle(party: Party): string {
  if (party.name !== null) return party.name;
  const names = party.guests.map((guest) => guest.name).join(", ");
  const extra = plusOneCount(party);
  return extra === 0 ? names : `${names} +${extra}`;
}

/** A flat party is one row, without a header. */
export const isFlat = (party: Party) => party.name === null && guestsIn(party) === 1;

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
