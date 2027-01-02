// Makes the body of a save of a party. Each change gives a new body.

import type { GuestInput, Party, UpdatePartyBody } from "../api";

/** The values of the fields of a guest or a plus one. */
export type GuestFields = { name: string; email: string; phone: string; tags: string[] };
export type PartyFields = { name: string; tags: string[]; address: string };
/** The values of one row. Only a flat row has the party fields. */
export type RowValues = { guest: GuestFields; party?: PartyFields };

const orNull = (text: string) => text.trim() || null;

/** Tags in small letters, without `#` or a duplicate. A space or a comma splits a tag. */
export function cleanTags(tags: string[]): string[] {
  const words = tags.flatMap((tag) => tag.toLowerCase().split(/[\s,#]+/));
  return [...new Set(words.filter(Boolean))];
}

const contactOf = ({ email, phone, tags }: GuestFields) => ({
  email: orNull(email),
  phone: orNull(phone),
  tags: cleanTags(tags),
});

export function toBody({ name, tags, address, guests }: Party): UpdatePartyBody {
  return { name, tags, address, guests };
}

export function withParty(body: UpdatePartyBody, fields: PartyFields): UpdatePartyBody {
  return {
    ...body,
    name: orNull(fields.name),
    tags: cleanTags(fields.tags),
    address: orNull(fields.address),
  };
}

const guestValues = (fields: GuestFields) => ({
  name: fields.name.trim(),
  ...contactOf(fields),
});

const partyValues = ({ name, address }: PartyFields) => ({
  name: orNull(name),
  address: orNull(address),
});

// The values of `typed` that are different from the values of `shown`.
function changesOf<T extends object>(shown: T, typed: T): Partial<T> {
  const changed = (Object.keys(typed) as (keyof T)[]).filter(
    (key) => JSON.stringify(typed[key]) !== JSON.stringify(shown[key]),
  );
  return Object.fromEntries(changed.map((key) => [key, typed[key]])) as Partial<T>;
}

const mapGuests = (body: UpdatePartyBody, change: (guest: GuestInput) => GuestInput) => ({
  ...body,
  guests: body.guests.map(change),
});

/**
 * Put the changes of the row of a guest or a plus one on a body. `shown` has the values that
 * the form showed. A field that the user did not change keeps the value of the body, because
 * that value can be newer. A guest can give the name of a plus one at each moment.
 */
export function withEdit(
  body: UpdatePartyBody,
  id: string,
  shown: RowValues,
  typed: { guest: GuestFields; party: PartyFields },
): UpdatePartyBody {
  const changes = changesOf(guestValues(shown.guest), guestValues(typed.guest));
  const changed = mapGuests(body, (guest) => {
    if (guest.id === id) return { ...guest, ...changes };
    const plus_ones = guest.plus_ones.map((plusOne) => {
      if (plusOne.id !== id) return plusOne;
      const name = changes.name === undefined ? plusOne.name : changes.name || null;
      return { ...plusOne, ...changes, name };
    });
    return { ...guest, plus_ones };
  });
  if (!shown.party) return changed;
  return {
    ...changed,
    ...changesOf(partyValues(shown.party), partyValues(typed.party)),
    // A flat row shows the party tags and the guest tags as one list, which goes to the guest.
    ...(changes.tags && { tags: [] }),
  };
}

export function withNewGuest(body: UpdatePartyBody, fields: GuestFields): UpdatePartyBody {
  const guest = { id: null, name: fields.name.trim(), ...contactOf(fields), plus_ones: [] };
  return { ...body, guests: [...body.guests, guest] };
}

/** Add a TBC plus one to a host. */
export function withNewPlusOne(body: UpdatePartyBody, hostId: string): UpdatePartyBody {
  const plusOne = { id: null, name: null, email: null, phone: null, tags: [] };
  return mapGuests(body, (guest) =>
    guest.id === hostId ? { ...guest, plus_ones: [...guest.plus_ones, plusOne] } : guest,
  );
}

/** Remove a guest or a plus one. A host takes its plus ones. */
export function without(body: UpdatePartyBody, id: string): UpdatePartyBody {
  const guests = body.guests
    .filter((guest) => guest.id !== id)
    .map((guest) => ({
      ...guest,
      plus_ones: guest.plus_ones.filter((plusOne) => plusOne.id !== id),
    }));
  return { ...body, guests };
}

/**
 * Change the tags of one row. `target` is `party`, `flat`, or the ID of a guest or a plus
 * one. A flat row shows the party tags and the guest tags as one list.
 */
export function withTags(body: UpdatePartyBody, target: string, tags: string[]): UpdatePartyBody {
  const clean = cleanTags(tags);
  if (target === "party") return { ...body, tags: clean };
  const flat = target === "flat";
  const id = flat ? body.guests[0].id : target;
  const changed = mapGuests(body, (guest) => {
    if (guest.id === id) return { ...guest, tags: clean };
    const plus_ones = guest.plus_ones.map((plusOne) =>
      plusOne.id === id ? { ...plusOne, tags: clean } : plusOne,
    );
    return { ...guest, plus_ones };
  });
  return flat ? { ...changed, tags: [] } : changed;
}
