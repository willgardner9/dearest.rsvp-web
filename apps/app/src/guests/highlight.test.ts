import { describe, expect, it } from "vite-plus/test";
import { highlight } from "./highlight";

const marked = (text: string, errors: number[] = []) =>
  highlight(text, new Set(errors))
    .filter(({ kind, error }) => kind !== null || error)
    .map(({ text, kind, error }) => [text, error ? `${kind}!` : kind]);

describe("highlight", () => {
  it.each(["", "a\n\nb\n", "The Smiths #x: John, +1\r\nAmanda <a@b.co>\t07700 900123"])(
    "keeps_each_character_of_%j",
    (text) => {
      const joined = highlight(text, new Set())
        .map((part) => part.text)
        .join("");
      expect(joined).toBe(text);
    },
  );

  it("marks_the_party_name_and_its_tags", () => {
    expect(marked("The Smiths #family: Jo")).toEqual([
      ["The Smiths ", "party"],
      ["#family", "tag"],
      [":", "party"],
    ]);
  });

  it("marks_guest_tags_plus_ones_and_contact_details", () => {
    expect(marked("Jo #vegan, +2, sam@example.com 07700 900123")).toEqual([
      ["#vegan", "tag"],
      ["+2", "plus"],
      ["sam@example.com", "contact"],
      ["07700 900123", "contact"],
    ]);
  });

  it("marks_a_long_number_after_a_plus_as_a_phone_number", () => {
    expect(marked("Jo +447700900123")).toEqual([["+447700900123", "contact"]]);
  });

  it("marks_only_the_lines_with_an_error", () => {
    expect(marked("Jo\n+1", [2])).toEqual([["+1", "plus!"]]);
  });
});
