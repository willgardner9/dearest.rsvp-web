import { describe, expect, it } from "vite-plus/test";
import { parseLines } from "./parseParties";
import { canAdd, lineAt, previewRows, shownErrors, shownLines, typedLine } from "./preview";

const numbers = (text: string, hidden: number | null) =>
  shownLines(parseLines(text), hidden).map((line) => line.line);

describe("preview", () => {
  it("a_position_gives_its_line", () => {
    expect(lineAt("Amy\nBo", 3)).toBe(1);
    expect(lineAt("Amy\nBo", 4)).toBe(2);
  });

  it("typing_hides_a_line_and_a_paste_does_not", () => {
    expect(typedLine("Amy\nBo", 6, "insertText")).toBe(2);
    expect(typedLine("Amy\nBo", 6, "insertFromPaste")).toBeNull();
    expect(typedLine("Amy\nBo", 6, "insertFromDrop")).toBeNull();
  });

  it("only_an_error_line_can_be_hidden", () => {
    expect(numbers("Amy\nBo bo@", 2)).toEqual([1]);
    expect(numbers("Amy\nBo bo@", 1)).toEqual([1, 2]);
    expect(numbers("Amy\nBo bo@", null)).toEqual([1, 2]);
  });

  it("the_errors_are_a_separate_list", () => {
    const lines = parseLines("Amy\nBo bo@\nCy cy@");
    expect(shownErrors(lines, 3).map((line) => line.line)).toEqual([2]);
    expect(shownErrors(lines, null).map((line) => line.line)).toEqual([2, 3]);
  });

  it("empty_lines_keep_the_numbers_of_the_box", () => {
    expect(numbers("Amy\n\nBo bo@", null)).toEqual([1, 3]);
  });

  it("a_hidden_error_still_stops_the_save", () => {
    expect(canAdd(parseLines("Amy\nBo bo@"))).toBe(false);
  });

  it("the_count_of_parties_has_limits", () => {
    expect(canAdd(parseLines(""))).toBe(false);
    expect(canAdd(parseLines("Amy\n".repeat(500)))).toBe(true);
    expect(canAdd(parseLines("Amy\n".repeat(501)))).toBe(false);
  });

  const rows = (text: string) =>
    previewRows(parseLines(text)[0]).map(({ level, name, details, tags }) => [
      level,
      name,
      details,
      tags,
    ]);

  it("one_guest_is_one_row_with_all_its_tags", () => {
    expect(rows("#work: Priya sam@example.com #vegan")).toEqual([
      [1, "Priya", "sam@example.com", ["work", "vegan"]],
    ]);
  });

  it("a_party_has_a_header_and_each_plus_one_is_below_its_host", () => {
    expect(rows("The Smiths #family: Jo, Barney, +1, Ben")).toEqual([
      [0, "The Smiths (4)", "", ["family"]],
      [1, "Jo", "", []],
      [1, "Barney", "", []],
      [2, null, "", []],
      [1, "Ben", "", []],
    ]);
  });
});
