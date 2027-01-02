// Read the reply form of the RSVP page.
import { attendField, nameField, shownNameField, type PartyRsvp } from "@dearest/blocks";
import type { SaveBody } from "./guestApi";

/**
 * Read only the fields that the RSVP of the party has, so a form cannot name a different event
 * or person. `typed` has the values of those fields, to show them in the form again.
 * A name is in `typed` only if the guest changed it, so the form shows the name as it is now.
 * `stale` is `true` if the form has a reply field or a name field that the RSVP does not have.
 * The invitation of the party then changed after the guest got the form.
 */
export function readForm(
  rsvp: PartyRsvp,
  form: Record<string, unknown>,
): { body: SaveBody; typed: Record<string, string>; stale: boolean } {
  const body: SaveBody = { replies: [], plus_one_names: [] };
  const typed: Record<string, string> = {};
  const names = new Set<string>();
  const fields = new Set<string>();
  for (const event of rsvp.events) {
    for (const person of event.people) {
      const field = attendField(event.id, person.guestId);
      fields.add(field);
      const value = form[field];
      if (value === "yes" || value === "no") {
        typed[field] = value;
        body.replies.push({
          event_id: event.id,
          guest_id: person.guestId,
          attending: value === "yes",
        });
      }

      // Only a plus one has a name field. That person can be at more than one event.
      if (person.plusOneOf === null || names.has(person.guestId)) continue;
      names.add(person.guestId);
      const nameAt = nameField(person.guestId);
      fields.add(nameAt);
      const name = form[nameAt];
      if (typeof name !== "string") continue;
      // The name can change after the guest got the form. So compare with the shown name.
      const current = person.name ?? "";
      const shown = form[shownNameField(person.guestId)];
      const trimmed = name.trim();
      if (trimmed === (typeof shown === "string" ? shown.trim() : current)) continue;
      typed[nameAt] = name;
      if (trimmed !== current) {
        body.plus_one_names.push({ guest_id: person.guestId, name: trimmed || null });
      }
    }
  }
  // `a:` and `n:` are the starts of `attendField` and `nameField`.
  const stale = Object.keys(form).some((key) => /^[an]:/.test(key) && !fields.has(key));
  return { body, typed, stale };
}
