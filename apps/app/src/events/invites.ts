import type { InvitesBody, Party } from "../api";
import { errorCode, errorMessage } from "../api/errors";
import { isFlat, partyTitle, tagsOf } from "../guests/guestList";

const groupIds = (guest: Party["guests"][number]) => [
  guest.id,
  ...guest.plus_ones.map(({ id }) => id),
];

/** Each person of a party, in the order of the rows. */
export const peopleIds = (party: Party) => party.guests.flatMap(groupIds);

/** The change that invites or removes the IDs. It holds only the IDs that change. */
export function setInvited(ids: string[], on: boolean, invited: ReadonlySet<string>): InvitesBody {
  const changed = ids.filter((id) => invited.has(id) !== on);
  return on ? { add: changed, remove: [] } : { add: [], remove: changed };
}

/** A click on a host changes its plus ones also. A click on a plus one changes only it. */
export function personClick(
  party: Party,
  personId: string,
  invited: ReadonlySet<string>,
): InvitesBody {
  const host = party.guests.find(({ id }) => id === personId);
  return setInvited(host ? groupIds(host) : [personId], !invited.has(personId), invited);
}

/**
 * The people that a tag names. A party tag names the full party. A guest tag names the
 * guest and its plus ones.
 */
export function tagIds(parties: Party[], tag: string): string[] {
  return parties.flatMap((party) => {
    if (party.tags.includes(tag)) return peopleIds(party);
    return party.guests.flatMap((guest) => {
      if (guest.tags.includes(tag)) return groupIds(guest);
      return guest.plus_ones.filter(({ tags }) => tags.includes(tag)).map(({ id }) => id);
    });
  });
}

/** One person of the guest list, as a row of the invite lists. */
export type PersonRow = {
  id: string;
  name: string;
  tags: string[];
  /** Who the person comes with, or `null` for a person who comes alone. */
  detail: string | null;
  party: Party;
};

export function personRows(parties: Party[]): PersonRow[] {
  return parties.flatMap((party) => {
    const row = (person: Party["guests"][number]["plus_ones"][number], detail: string | null) => ({
      id: person.id,
      name: person.name ?? "TBC guest",
      tags: [...new Set([...party.tags, ...person.tags])],
      detail,
      party,
    });
    return party.guests.flatMap((guest) => [
      row(guest, isFlat(party) ? null : partyTitle(party)),
      ...guest.plus_ones.map((plusOne) => row(plusOne, `Guest of ${guest.name}`)),
    ]);
  });
}

const digits = (text: string) => text.replace(/\D/g, "");

/**
 * The rows of the selected tag that match the query. `#` looks at tags only. A full tag shows the people that
 * the tag names, and a part of a tag shows the people that have such a tag.
 */
export function filterRows(
  rows: PersonRow[],
  parties: Party[],
  selected: string | null,
  query: string,
): PersonRow[] {
  const tagged = selected === null ? null : new Set(tagIds(parties, selected));
  const text = query.trim().toLowerCase();
  const number = /^[\d\s+().-]+$/.test(text) ? digits(text) : "";
  const people = new Map(
    parties.flatMap((party) =>
      party.guests.flatMap((guest) => [guest, ...guest.plus_ones]).map((p) => [p.id, p]),
    ),
  );
  const tag = text.startsWith("#") ? text.slice(1) : null;
  const named = new Set(
    tag === null
      ? []
      : tagsOf(parties)
          .filter((name) => name.toLowerCase() === tag)
          .flatMap((name) => tagIds(parties, name)),
  );
  return rows.filter((row) => {
    if (tagged && !tagged.has(row.id)) return false;
    if (text === "") return true;
    if (named.size > 0) return named.has(row.id);
    if (tag !== null) return row.tags.some((t) => t.toLowerCase().includes(tag));
    const person = people.get(row.id);
    return (
      [row.name, row.party.name, person?.email, ...row.tags].some((value) =>
        value?.toLowerCase().includes(text),
      ) ||
      (number.length >= 3 && digits(person?.phone ?? "").includes(number))
    );
  });
}

/** The text for a failed change. The page has no fields to check. */
export function inviteErrorText(error: unknown): string {
  if (errorCode(error) === "invalid_input") return "The guest list changed. Try again.";
  return errorMessage(error);
}
