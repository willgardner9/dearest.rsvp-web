// Splits the typed text into parts with a colour. The parts together are the full text.

import { digits, MIN_PHONE_DIGITS, PHONE_RUN } from "./parseParties";

export type Kind = "party" | "colon" | "tag" | "plus" | "contact";
export type Part = { text: string; kind: Kind | null; error: boolean };

const EMAIL_WORD = /[^\s,<>]*@[^\s,<>]*/g;
const TAG_WORD = /(?<![^\s,])#[^\s,:]*/g;
const PLUS_WORD = new RegExp(`(?<![^\\s,])\\+\\d{1,${MIN_PHONE_DIGITS - 1}}(?![^\\s,])`, "g");

/** The kind of each character of a line. A later paint replaces an earlier one. */
function kindsOf(line: string): (Kind | null)[] {
  const kinds: (Kind | null)[] = Array.from({ length: line.length }, () => null);
  function paint(kind: Kind, pattern: RegExp, from: number, to: number) {
    for (const match of line.slice(from, to).matchAll(pattern)) {
      const start = from + match.index;
      kinds.fill(kind, start, start + match[0].length);
    }
  }

  const colon = line.indexOf(":");
  const guests = colon + 1;
  if (colon >= 0) {
    kinds.fill("party", 0, guests);
    kinds[colon] = "colon";
    paint("tag", TAG_WORD, 0, colon);
  }
  for (const match of line.slice(guests).matchAll(PHONE_RUN)) {
    if (digits(match[0]) < MIN_PHONE_DIGITS) continue;
    const start = guests + match.index;
    kinds.fill("contact", start, start + match[0].trimEnd().length);
  }
  paint("contact", EMAIL_WORD, guests, line.length);
  paint("tag", TAG_WORD, guests, line.length);
  paint("plus", PLUS_WORD, guests, line.length);
  return kinds;
}

export function highlight(text: string, errorLines: ReadonlySet<number>): Part[] {
  const parts: Part[] = [];
  let line = 1;
  // The captured line ends are at the odd positions.
  text.split(/(\r\n|\r|\n)/).forEach((piece, index) => {
    if (index % 2 === 1) {
      parts.push({ text: piece, kind: null, error: false });
      line++;
      return;
    }
    const error = errorLines.has(line);
    const kinds = kindsOf(piece);
    let start = 0;
    for (let i = 1; i <= piece.length; i++) {
      if (i < piece.length && kinds[i] === kinds[start]) continue;
      parts.push({ text: piece.slice(start, i), kind: kinds[start], error });
      start = i;
    }
  });
  return parts;
}
