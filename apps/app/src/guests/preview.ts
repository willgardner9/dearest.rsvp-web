// Decides what the live preview of the guest list shows.

import { guestsIn, isFlat, partyTitle } from "./guestList";
import { MAX_PARTIES, type ParsedGuest, type ParsedLine, type ParsedPlusOne } from "./parseParties";

/** The line of a position in the box. The first line is 1. */
export function lineAt(text: string, position: number): number {
  return text.slice(0, position).split("\n").length;
}

/** The line that the user types on. A paste or a drop is not typed text. */
export function typedLine(text: string, position: number, inputType: string): number | null {
  if (inputType === "insertFromPaste" || inputType === "insertFromDrop") return null;
  return lineAt(text, position);
}

/** All lines, without the error of the line `hidden`. */
export function shownLines(lines: ParsedLine[], hidden: number | null): ParsedLine[] {
  return lines.filter((item) => item.error === null || item.line !== hidden);
}

/** The errors that the preview shows. */
export function shownErrors(lines: ParsedLine[], hidden: number | null): ParsedLine[] {
  return shownLines(lines, hidden).filter((item) => item.error !== null);
}

/** A hidden error also stops the save, so give all lines here. */
export function canAdd(lines: ParsedLine[]): boolean {
  return (
    lines.length > 0 && lines.length <= MAX_PARTIES && lines.every((item) => item.error === null)
  );
}

/** A row of the preview. Level 0 is a party, 1 is a guest and 2 is a plus one. */
export type PreviewRow = { level: 0 | 1 | 2; name: string | null; details: string; tags: string[] };

const contactOf = ({ email, phone }: ParsedGuest | ParsedPlusOne) =>
  [email, phone].filter(Boolean).join(", ");

const rowOf = (level: 1 | 2, person: ParsedGuest | ParsedPlusOne): PreviewRow => ({
  level,
  name: person.name,
  details: contactOf(person),
  tags: person.tags,
});

/** The rows of a typed party, as the table shows them after the save. */
export function previewRows(party: ParsedLine): PreviewRow[] {
  if (isFlat(party)) {
    const row = rowOf(1, party.guests[0]);
    return [{ ...row, tags: [...new Set([...party.tags, ...row.tags])] }];
  }
  const title = `${partyTitle(party)} (${guestsIn(party)})`;
  return [
    { level: 0, name: title, details: "", tags: party.tags },
    ...party.guests.flatMap((guest) => [
      rowOf(1, guest),
      ...guest.plus_ones.map((plusOne) => rowOf(2, plusOne)),
    ]),
  ];
}
