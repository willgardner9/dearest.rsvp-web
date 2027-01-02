import type { EventQuestion, EventReply, Party, WeddingEvent } from "../api";
import { personRows } from "./invites";

/**
 * One invited person and the reply. `attending` is `null` with no reply.
 * `answers` has one text for each question of the event, `""` for no answer.
 */
export type ReplyRow = {
  guestId: string;
  name: string;
  detail: string | null;
  attending: boolean | null;
  answers: string[];
};

/**
 * The text of one answer, `""` for no answer. A change of the questions can leave
 * an answer to an option that is gone. It is no answer, and its ID does not show.
 */
function answerTo(question: EventQuestion, reply: EventReply): string {
  const value = reply.answers[question.id] ?? "";
  if (question.kind === "text") return value;
  return question.options.find((option) => option.id === value)?.label ?? "";
}

export function replyRows(
  parties: Party[],
  event: WeddingEvent,
  replies: EventReply[],
): ReplyRow[] {
  const invited = new Set(event.guest_ids);
  const byGuest = new Map(replies.map((reply) => [reply.guest_id, reply]));
  return personRows(parties)
    .filter(({ id }) => invited.has(id))
    .map(({ id, name, detail }) => {
      const reply = byGuest.get(id);
      return {
        guestId: id,
        name,
        detail,
        attending: reply?.attending ?? null,
        answers: event.questions.map((question) =>
          reply?.attending ? answerTo(question, reply) : "",
        ),
      };
    });
}

export function replySummary(rows: ReplyRow[]): string {
  const count = (answer: boolean | null) =>
    rows.filter(({ attending }) => attending === answer).length;
  return `${count(true)} coming · ${count(false)} not coming · ${count(null)} no reply`;
}

/** The replies of the people in the table. The totals and the summary use the same people. */
export function invitedReplies(rows: ReplyRow[], replies: EventReply[]): EventReply[] {
  const shown = new Set(rows.map((row) => row.guestId));
  return replies.filter((reply) => shown.has(reply.guest_id));
}

/** For each `choice` question, the number of people who come for each option. */
export function choiceTotals(
  questions: EventQuestion[],
  replies: EventReply[],
): { label: string; text: string }[] {
  const coming = replies.filter((reply) => reply.attending);
  return questions
    .filter((question) => question.kind === "choice")
    .map((question) => {
      const answers = coming.map((reply) => answerTo(question, reply));
      const count = (label: string) => answers.filter((answer) => answer === label).length;
      const parts = question.options.map(({ label }) => `${label} ${count(label)}`);
      if (count("") > 0) parts.push(`No answer ${count("")}`);
      return { label: question.label, text: parts.join(" · ") };
    });
}

/** The number of replies that a removal of these people deletes. */
export function repliesLost(replies: EventReply[], guestIds: string[]): number {
  const removed = new Set(guestIds);
  return replies.filter((reply) => removed.has(reply.guest_id)).length;
}
