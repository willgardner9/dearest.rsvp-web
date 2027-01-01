import type { InvitesBody, Party } from "../api";
import { errorCode, errorMessage } from "../api/errors";
import { searchParties, tagsOf } from "../guests/guestList";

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

/**
 * The parties on the screen and the people that the bulk buttons change. A tag shows
 * each party in full, but the buttons change only the people of the tag.
 */
export function inviteView(parties: Party[], selected: string | null, query: string) {
  // A new load of the guest list can remove the selected tag.
  const tag = selected !== null && tagsOf(parties).includes(selected) ? selected : null;
  const tagged = tag === null ? parties : parties.filter((p) => tagIds([p], tag).length > 0);
  const shown = searchParties(tagged, query);
  const targetIds = tag === null ? shown.flatMap(peopleIds) : tagIds(shown, tag);
  const scope = query.trim() !== "" ? "shown" : tag === null ? "all" : `#${tag}`;
  return { tag, shown, targetIds, scope };
}

/** The text for a failed change. The page has no fields to check. */
export function inviteErrorText(error: unknown): string {
  if (errorCode(error) === "invalid_input") return "The guest list changed. Try again.";
  return errorMessage(error);
}

/** The ticks that are not saved. Each entry is a person ID and the wanted state. */
export type Draft = ReadonlyMap<string, boolean>;

export function editDraft(draft: Draft, { add, remove }: InvitesBody): Draft {
  const next = new Map(draft);
  for (const id of add) next.set(id, true);
  for (const id of remove) next.set(id, false);
  return next;
}

/** The boxes to show, and the change to save. It ignores people that are gone. */
export function draftInvites(parties: Party[], saved: ReadonlySet<string>, draft: Draft) {
  const ids = parties.flatMap(peopleIds);
  const add = ids.filter((id) => draft.get(id) === true && !saved.has(id));
  const remove = ids.filter((id) => draft.get(id) === false && saved.has(id));
  const invited = new Set([...saved, ...add]);
  for (const id of remove) invited.delete(id);
  return { invited, change: { add, remove } };
}

/** The draft after a save. A tick from during the save stays. */
export function forgetSent(draft: Draft, { add, remove }: InvitesBody): Draft {
  const next = new Map(draft);
  for (const id of add) if (next.get(id) === true) next.delete(id);
  for (const id of remove) if (next.get(id) === false) next.delete(id);
  return next;
}
