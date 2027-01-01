import type { InvitesBody, Party } from "../api";
import { errorCode, errorMessage } from "../api/errors";

const groupIds = (guest: Party["guests"][number]) => [
  guest.id,
  ...guest.plus_ones.map(({ id }) => id),
];

/** Each person of a party, in the order of the rows. */
export const peopleIds = (party: Party) => party.guests.flatMap(groupIds);

export function partyState(party: Party, invited: ReadonlySet<string>): "on" | "off" | "part" {
  const ids = peopleIds(party);
  const count = ids.filter((id) => invited.has(id)).length;
  if (count === 0) return "off";
  return count === ids.length ? "on" : "part";
}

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

/** The text for a failed change. The page has no fields to check. */
export function inviteErrorText(error: unknown): string {
  if (errorCode(error) === "invalid_input") return "The guest list changed. Try again.";
  return errorMessage(error);
}
