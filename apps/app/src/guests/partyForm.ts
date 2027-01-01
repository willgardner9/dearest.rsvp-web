// Makes the body of a save of a party. Each change gives a new body.

import type { GuestInput, Party, UpdatePartyBody } from "../api";

/** The values of the fields of a guest or a plus one. */
export type GuestFields = { name: string; email: string; phone: string; tags: string[] };
export type PartyFields = { name: string; tags: string[]; address: string };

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

const mapGuests = (body: UpdatePartyBody, change: (guest: GuestInput) => GuestInput) => ({
  ...body,
  guests: body.guests.map(change),
});

/** Change the guest or the plus one with this ID. */
export function withGuest(body: UpdatePartyBody, id: string, fields: GuestFields): UpdatePartyBody {
  return mapGuests(body, (guest) => {
    if (guest.id === id) return { ...guest, name: fields.name.trim(), ...contactOf(fields) };
    const plus_ones = guest.plus_ones.map((plusOne) =>
      plusOne.id === id ? { id, name: orNull(fields.name), ...contactOf(fields) } : plusOne,
    );
    return { ...guest, plus_ones };
  });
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
