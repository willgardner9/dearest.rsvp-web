import type { Party } from "../api";

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export const guestCountText = (count: number) => plural(count, "guest", "guests");
export const partyCountText = (count: number) => plural(count, "party", "parties");

export function countText(parties: Party[]): string {
  const guests = parties.reduce((sum, party) => sum + party.guests.length, 0);
  return `${guestCountText(guests)} in ${partyCountText(parties.length)}`;
}

const PHONE_CHARS = /^[\d\s+().-]+$/;
const digits = (text: string) => text.replace(/\D/g, "");

/** The parties that have a guest who matches the query. Each party stays full. */
export function searchParties(parties: Party[], query: string): Party[] {
  const text = query.trim().toLowerCase();
  if (text === "") return parties;
  // Compare the digits only for a query that looks like a phone number.
  const number = PHONE_CHARS.test(text) ? digits(text) : "";
  return parties.filter((party) =>
    party.guests.some(
      ({ name, email, phone }) =>
        name.toLowerCase().includes(text) ||
        email?.toLowerCase().includes(text) ||
        (number.length >= 3 && digits(phone ?? "").includes(number)),
    ),
  );
}
