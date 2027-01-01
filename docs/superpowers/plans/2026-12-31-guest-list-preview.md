# Guest list live preview: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the two add modes of the guest list with one text box and a live preview of the parties.

**Architecture:** `parseParties.ts` stays the only reader of lines. A new pure module, `preview.ts`, decides which errors the preview hides. `AddParties.tsx` shows the box and the preview.

**Tech Stack:** React 19, Mantine 9.9, TypeScript, `vite-plus/test`.

**Spec:** `docs/superpowers/specs/2026-12-31-guest-list-preview-design.md`

## Global Constraints

- Change `dearest.rsvp-web` only. The API, the rules of a line, the table, the search and the edit window do not change.
- The content is one centered column, at most 960 px wide.
- The limit of 500 parties stays (`MAX_PARTIES`).
- A failed save must not lose the typed text.
- Write UI text and comments in Simplified Technical English.
- Add no dependency.
- Work on the branch `feat/guest-list-preview`, from the latest `origin/main`.

## Review Focus

1. A paste whose last line has an error. The user expects to see the error at once (Task 1).
2. An error on the line with the cursor. The button must stay off (Task 1).
3. Cmd+Enter while a hidden error exists. The user expects to see the error (Task 2, manual).
4. Empty lines between parties. The error must show the line number of the box (Task 1).
5. A second click or Cmd+Enter during a save must not add the parties two times (Task 2, manual).

---

### Task 1: Preview logic

**Files:**

- Create: `apps/app/src/guests/preview.ts`
- Test: `apps/app/src/guests/preview.test.ts`

**Interfaces:**

- Consumes: `parseLines(text): ParsedLine[]` and `MAX_PARTIES` from `./parseParties`.
- Produces:
  - `typedLine(text: string, position: number, inputType: string): number | null`: the line (from 1) that the user types on. It is `null` for a paste or a drop (`inputType` is `insertFromPaste` or `insertFromDrop`).
  - `lineAt(text: string, position: number): number`: the line (from 1) of a position.
  - `shownLines(lines: ParsedLine[], hidden: number | null): ParsedLine[]`: all lines, without the error line with the number `hidden`.
  - `canAdd(lines: ParsedLine[]): boolean`: 1 to `MAX_PARTIES` lines, and no error.

- [ ] **Step 1: Make the branch and commit the documents**

```bash
git fetch origin && git switch -c feat/guest-list-preview origin/main
git add docs/superpowers/specs/2026-12-31-guest-list-preview-design.md docs/superpowers/plans/2026-12-31-guest-list-preview.md
git commit -m "docs: design and plan of the guest list preview"
```

- [ ] **Step 2: Write the failing tests**

```ts
import { describe, expect, it } from "vite-plus/test";
import { parseLines } from "./parseParties";
import { canAdd, lineAt, shownLines, typedLine } from "./preview";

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
});
```

- [ ] **Step 3: Run the tests and make sure that they fail**

Run: `yarn workspace @dearest/app test preview`
Expected: FAIL, because `./preview` does not exist.

- [ ] **Step 4: Write the four functions in `preview.ts`**

Count the `\n` characters before the position. A textarea gives only `\n`.

- [ ] **Step 5: Run the tests and make sure that they pass**

Run: `yarn workspace @dearest/app test preview`
Expected: PASS, 6 tests.

- [ ] **Step 6: Commit**

```bash
git add apps/app/src/guests/preview.ts apps/app/src/guests/preview.test.ts
git commit -m "feat(app): add the logic of the guest preview"
```

---

### Task 2: The page

**Files:**

- Modify: `apps/app/src/guests/AddParties.tsx` (write it again)
- Modify: `apps/app/src/pages/GuestsPage.tsx`
- Modify: `apps/app/src/guests/parseParties.ts` (delete `hasManyLines`)
- Modify: `apps/app/src/guests/parseParties.test.ts` (delete the `hasManyLines` tests and its import)
- Modify: `README.md` (the `/w/$tenantId/guests` row)

**Interfaces:**

- Consumes: the four functions of Task 1, `useAddParties(tenantId)`, `guestCountText`, `partyCountText`.
- Produces: `AddParties({ tenantId }: { tenantId: string })`, the same as today.

- [ ] **Step 1: Write `AddParties.tsx` again**

State: `text: string` and `hidden: number | null`. Keep the `saving` ref and the request body (`{ address: null, guests }` for each line).

Layout, from the top:

- The error alert "Could not add the parties", as today.
- Heading "Add guests" and the text "One line is one party: the people who get one invitation."
- `SimpleGrid cols={{ base: 1, sm: 2 }}` with the box and the preview panel.
- The button, on the right.

Box:

- `Textarea` with `aria-label="Guests, one party on each line"`, `autosize`, `minRows={6}`, `maxRows={16}`, `readOnly` during a save.
- Below it: "Put a comma between guests. You can paste a list."
- `onChange`: set `text`, and set `hidden` from `typedLine` with `nativeEvent.inputType`. Call `add.reset()` only if there is an error.
- `onSelect`: set `hidden` to `null` if `lineAt` gives a different line from `hidden`.
- `onBlur`: set `hidden` to `null`.
- `onKeyDown`: Enter with `metaKey` or `ctrlKey` does the same as the button. If `canAdd` is false, set `hidden` to `null`.

Preview panel (`Paper` with a stone-1 background):

- No lines: the three examples below, each with its text.

  | Example                                | Text                  |
  | -------------------------------------- | --------------------- |
  | `Priya Patel`                          | One guest             |
  | `John Smith, Amanda Smith`             | Two guests, one party |
  | `Sam Lee sam@example.com 07700 900123` | With email and phone  |

- With lines: the heading `Preview: ${partyCountText(lines.length)}`, then one row for each line of `shownLines`, with a divider between rows.
- A good line: one rose `Badge` (`variant="light"`, `tt="none"`) for each guest name. The email and phone are dimmed text after the badge. Long text must wrap (`overflowWrap: "anywhere"`).
- An error line: `Line ${line}: ${error}` in red.
- More than `MAX_PARTIES`: "Add 500 parties or fewer at a time." in red, above the rows.
- The rows are in a `ScrollArea.Autosize mah={360}`.

Button:

- Text: "Add parties" with no lines, else `Add ${partyCountText(lines.length)}`.
- `disabled={!canAdd(lines)}`, `loading={add.isPending}`.
- After a good save: set `text` to `""` and put the focus in the box (use a ref).

- [ ] **Step 2: Change `GuestsPage.tsx`**

Use `<Stack gap="xl" maw={960} mx="auto" pt="xl" px="md">`. Delete the line with "No guests yet. Add your first party above."

- [ ] **Step 3: Delete `hasManyLines` and its tests, and change the README row**

New row text: "The guest list: add parties in a text box with a live preview, search, edit and delete them".

- [ ] **Step 4: Run all checks**

Run: `yarn test && yarn typecheck && yarn check`
Expected: all pass.

- [ ] **Step 5: Do a manual check in the local stack**

Start the stack as the "Local stack" section of `README.md` says. Open the guest list page. Make sure that:

- An empty box shows the three examples.
- `John Smith, Amanda Smith` shows one row with two badges.
- `Bo bo@` shows no error while you type. It shows the error after you press Cmd+Enter or leave the box.
- A paste with an error on the last line shows the error at once.
- Two quick presses of Cmd+Enter add the parties one time.
- After a save, the box is empty and has the focus.
- At 375 px width, the preview is below the box, and nothing scrolls to the side.

- [ ] **Step 6: Commit**

```bash
git add apps/app/src/guests apps/app/src/pages/GuestsPage.tsx README.md
git commit -m "feat(app): add guests in one box with a live preview"
```
