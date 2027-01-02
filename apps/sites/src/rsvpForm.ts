// Read the reply form of the RSVP page.
import {
  answerField,
  attendField,
  nameField,
  shownNameField,
  type PartyRsvp,
  type RsvpErrors,
} from "@dearest/blocks";
import type { Problem, SaveBody } from "./guestApi";

/**
 * Read only the fields that the RSVP of the party has, so a form cannot name a different event
 * or person. `typed` has the values of those fields, to show them in the form again.
 * A name is in `typed` only if the guest changed it, so the form shows the name as it is now.
 * `typed` has each answer, also of a person who does not come. `body` has only the answers
 * of a person who comes, without the blank ones.
 * `stale` is `true` if the invitation of the party changed after the guest got the form:
 * - The form has a reply field, a name field or an answer field that the RSVP does not have.
 * - A person comes, and the form has no field for a question of the event. A browser always
 *   sends a text field and a select, also if they are blank or hidden.
 * `unchosen` is `true` if a person has an answer that is not blank, but no choice.
 */
export function readForm(
  rsvp: PartyRsvp,
  form: Record<string, unknown>,
): { body: SaveBody; typed: Record<string, string>; stale: boolean; unchosen: boolean } {
  const body: SaveBody = { replies: [], plus_one_names: [] };
  const typed: Record<string, string> = {};
  const names = new Set<string>();
  const fields = new Set<string>();
  let unshown = false;
  let unchosen = false;
  for (const event of rsvp.events) {
    for (const person of event.people) {
      const field = attendField(event.id, person.guestId);
      fields.add(field);
      const answers: Record<string, string> = {};
      const value = form[field];
      const chosen = value === "yes" || value === "no";
      for (const question of event.questions) {
        const answerAt = answerField(event.id, person.guestId, question.id);
        fields.add(answerAt);
        const answer = form[answerAt];
        if (typeof answer !== "string") {
          // A save would delete an answer that the form did not show.
          if (value === "yes") unshown = true;
          continue;
        }
        typed[answerAt] = answer;
        if (!answer.trim()) continue;
        answers[question.id] = answer;
        if (!chosen) unchosen = true;
      }

      if (chosen) {
        typed[field] = value;
        body.replies.push({
          event_id: event.id,
          guest_id: person.guestId,
          attending: value === "yes",
          answers: value === "yes" ? answers : {},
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
  // `a:`, `n:` and `q:` are the starts of `attendField`, `nameField` and `answerField`.
  const unknown = Object.keys(form).some((key) => /^[anq]:/.test(key) && !fields.has(key));
  return { body, typed, stale: unshown || unknown, unchosen };
}

// The text for each code of the API. `required` depends on the type of the question.
const PROBLEM_TEXTS = new Map([
  ["too_long", "Use 500 characters or less."],
  ["unknown_option", "Pick one."],
]);

/** The error text of each field that the API rejects. */
export function readProblems(rsvp: PartyRsvp, problems: Problem[]): RsvpErrors {
  const questions = rsvp.events.flatMap((event) => event.questions);
  const textOf = ({ questionId, code }: Problem) => {
    if (code !== "required") return PROBLEM_TEXTS.get(code) ?? "Check this answer.";
    const question = questions.find(({ id }) => id === questionId);
    return question?.kind === "choice" ? "Pick one." : "Enter an answer.";
  };
  return Object.fromEntries(
    problems.map((problem) => [
      answerField(problem.eventId, problem.guestId, problem.questionId),
      textOf(problem),
    ]),
  );
}
