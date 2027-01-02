import type { EventReply, Party, WeddingEvent } from "../api";
import { personRows } from "./invites";

/** One invited person and the reply. `attending` is `null` with no reply. */
export type ReplyRow = {
  guestId: string;
  name: string;
  detail: string | null;
  attending: boolean | null;
};

export function replyRows(
  parties: Party[],
  event: WeddingEvent,
  replies: EventReply[],
): ReplyRow[] {
  const invited = new Set(event.guest_ids);
  const answers = new Map(replies.map((reply) => [reply.guest_id, reply.attending]));
  return personRows(parties)
    .filter(({ id }) => invited.has(id))
    .map(({ id, name, detail }) => ({
      guestId: id,
      name,
      detail,
      attending: answers.get(id) ?? null,
    }));
}

export function replySummary(rows: ReplyRow[]): string {
  const count = (answer: boolean | null) =>
    rows.filter(({ attending }) => attending === answer).length;
  return `${count(true)} coming · ${count(false)} not coming · ${count(null)} no reply`;
}

/** The number of replies that a removal of these people deletes. */
export function repliesLost(replies: EventReply[], guestIds: string[]): number {
  const removed = new Set(guestIds);
  return replies.filter((reply) => removed.has(reply.guest_id)).length;
}
