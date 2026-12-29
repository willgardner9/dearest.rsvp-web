import type { Party, UpdatePartyBody } from "../api";

/** The values of the fields. `key` names a guest in the list on the screen. */
export type PartyForm = {
  address: string;
  guests: { key: string; id: string | null; name: string; email: string; phone: string }[];
};

export function toForm(party: Party): PartyForm {
  return {
    address: party.address ?? "",
    guests: party.guests.map(({ id, name, email, phone }) => ({
      key: id,
      id,
      name,
      email: email ?? "",
      phone: phone ?? "",
    })),
  };
}

const orNull = (text: string) => text.trim() || null;

export function toBody(form: PartyForm): UpdatePartyBody {
  return {
    address: orNull(form.address),
    guests: form.guests.map(({ id, name, email, phone }) => ({
      id,
      name: name.trim(),
      email: orNull(email),
      phone: orNull(phone),
    })),
  };
}
