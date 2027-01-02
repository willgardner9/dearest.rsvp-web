// Read the reply form of the RSVP page.
import { attendField, nameField, type PartyRsvp } from "@dearest/blocks";
import type { SaveBody } from "./guestApi";

/**
 * Read only the fields that the RSVP of the party has, so a form cannot name a different event
 * or person. `typed` has the values of those fields, to show them in the form again.
 */
export function readForm(
  rsvp: PartyRsvp,
  form: Record<string, unknown>,
): { body: SaveBody; typed: Record<string, string> } {
  const body: SaveBody = { replies: [], plus_one_names: [] };
  const typed: Record<string, string> = {};
  const names = new Set<string>();
  for (const event of rsvp.events) {
    for (const person of event.people) {
      const field = attendField(event.id, person.guestId);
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
      const name = form[nameAt];
      if (typeof name !== "string") continue;
      typed[nameAt] = name;
      const trimmed = name.trim();
      if (trimmed !== (person.name ?? "")) {
        body.plus_one_names.push({ guest_id: person.guestId, name: trimmed || null });
      }
    }
  }
  return { body, typed };
}
