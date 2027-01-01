// Decides what the live preview of the guest list shows.

import { MAX_PARTIES, type ParsedLine } from "./parseParties";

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
