# Edit in Place Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A couple edits the wedding website on the page itself, and a text block is one text that they can format.

**Architecture:** The framed page `apps/app/preview.html` becomes the editor. It applies each edit to its own copy of the document at once, and sends the edit to the builder with `postMessage`. The builder applies the same edit with the same function, saves the draft as now, and sends the document back with the number of edits that it received.

**Tech Stack:** React 19, Tiptap 3.35.3, dnd-kit, CSS modules, Mantine 9 (builder only), valibot (`packages/blocks` only), `vp test`.

**Spec:** [Edit in place: design](../specs/2026-12-30-edit-in-place-design.md)

## Global Constraints

- Backward compatibility is not necessary. Write no conversion for old blocks.
- No file that `apps/app/src/preview/` imports can import Mantine, the router or the API layer.
- Tiptap and dnd-kit stay out of `packages/blocks` and `apps/sites`. Guests download no JavaScript.
- Each side accepts a message only from the other side, on the same origin.
- A new `@tiptap/*` dependency has the exact version `3.35.3`.
- An edit that has no effect returns the same document object. Unknown fields stay in the document.
- Comments, commit messages and UI text use short, simple sentences. UI text uses the exact words in this plan.
- The repository has no DOM test library. Test pure functions and static markup. Check the DOM behaviour in the browser with `just up`.
- Before each commit, run `yarn fmt`, `yarn typecheck` and `yarn test`.

## Review Focus

1. **Fast typing, and an old document comes back:** no text is lost and the cursor does not move. Task 2, `accepts_only_a_document_with_all_edits`.
2. **An edit for a page or a block that is not there now:** the document does not change. Task 2, `ignores_an_edit_with_no_target`.
3. **Text pasted from Word or Google Docs, with tables, images and an `h4`:** the block stays valid for a guest. Task 1, `makes_only_what_a_guest_page_can_show`.
4. **The couple clears the page title, or pastes a line break in it:** the page keeps a name of one line. Task 3, `page_title_is_one_line`.
5. **A block with only an empty heading:** a guest sees nothing. Task 1, `is_empty_rich_text: true for an empty heading`.

## File Structure

| File                                              | Job                                                                           |
| ------------------------------------------------- | ----------------------------------------------------------------------------- |
| `packages/blocks/src/richText.ts`, `RichTextView` | The heading node                                                              |
| `packages/blocks/src/textBlock.tsx`               | The content `{ body }`, and `TextSection`, the frame that the editor uses too |
| `packages/blocks/src/SitePage.tsx`, `GatePage`    | A place for the edit parts                                                    |
| `apps/app/src/site/draft.ts`                      | `PageEdit` and `applyPageEdit`                                                |
| `apps/app/src/preview/message.ts`                 | The messages of the two sides                                                 |
| `apps/app/src/preview/main.tsx`                   | The state of the framed page: document, mode and number of sent edits         |
| `apps/app/src/preview/EditedPage.tsx`             | `SitePage` or `GatePage` with the edit parts                                  |
| `apps/app/src/preview/PageTitleInput.tsx`         | The page title                                                                |
| `apps/app/src/preview/TextBlockEditor.tsx`        | The text editor of one block                                                  |
| `apps/app/src/preview/blockEditors.ts`            | The editor for each block type                                                |
| `apps/app/src/preview/EditableBlocks.tsx`         | The list, the drag, the focus and the empty page. It knows nothing about text |
| `apps/app/src/preview/BlockControls.tsx`          | "+", the handle and its menu                                                  |
| `apps/app/src/preview/FormatToolbar.tsx`          | The toolbar and the link field                                                |
| `apps/app/src/preview/edit.module.css`            | The styles of the edit parts                                                  |

Task 4 deletes `BlockCard.tsx`, `TextBlockForm.tsx` and `RichTextInput.tsx` from `apps/app/src/site/`.

---

### Task 1: A text block is one formatted text

**Files:**

- Modify: `packages/blocks/src/richText.ts`, `RichTextView.tsx`, `textBlock.tsx`, `textBlock.module.css`, `index.ts`
- Modify: `apps/app/src/site/richTextExtensions.ts`, `RichTextInput.tsx`, `TextBlockForm.tsx`, `BlockCard.tsx`, `draft.ts`, `apps/app/package.json`
- Test: `richText.test.tsx`, `textBlock.test.tsx`, `richTextExtensions.test.ts`, and each test that uses the `heading` field (`rg -l "heading" packages apps -g '*.test.*'`)

**Interfaces:**

- Produces: `type Heading = { type: "heading"; attrs: { level: 2 | 3 }; content: Inline[] }`, in `RichTextNode`
- Produces: `type TextContent = { body: RichTextDoc }`
- Produces: `TextSection({ children }: { children: ReactNode })`, exported from `@dearest/blocks`. It renders `<section><div class="body">`.
- Produces: `isEmptyBlock(block: SiteBlock): boolean` in `draft.ts`, moved from `BlockCard.tsx`
- Produces: `HEADING_SHORTCUTS: { find: RegExp; level: 2 | 3 }[]` in `richTextExtensions.ts`

- [ ] **Step 1: Write the failing tests**

```tsx
// richText.test.tsx
const heading = (level: unknown, ...content: unknown[]) => ({
  type: "heading",
  attrs: { level },
  content,
});

it("renders_headings", () => {
  expect(render(doc(heading(2, text("Travel")), heading(3, text("By car"))))).toBe(
    "<h2>Travel</h2><h3>By car</h3>",
  );
});
// In `rejects_unknown_input`, replace the heading row:
(["a heading level that is not 2 or 3", doc(heading(1, text("a")))],
  // In `is_empty_rich_text: true for %s`:
  ["an empty heading", doc(heading(2), heading(3, text(" ")))],
  // In `is_empty_rich_text: false for %s`:
  ["one letter in a heading", doc(heading(2, text("a")))],
  // textBlock.test.tsx. These replace the old tests.
  it("reads_only_the_body", () => {
    const defaults = { body: { type: "doc", content: [] } };
    expect(textBlock.defaults).toStrictEqual(defaults);
    expect(v.parse(textBlock.schema, {})).toStrictEqual(defaults);
    expect(v.parse(textBlock.schema, { heading: "Travel" })).toStrictEqual(defaults);
  }));
it("renders_the_body", () => {
  expect(render({ body })).toMatch(/^<section[^>]*><div[^>]*><p>Hello<\/p><\/div><\/section>$/);
});
it("renders_nothing_without_text", () => {
  expect(render({})).toBe("");
  expect(render({ body: emptyBody })).toBe("");
});

// richTextExtensions.test.ts
it("makes_only_what_a_guest_page_can_show", () => {
  expect(Object.keys(schema.nodes).sort()).toEqual([
    "bulletList",
    "doc",
    "hardBreak",
    "heading",
    "listItem",
    "orderedList",
    "paragraph",
    "text",
  ]);
  expect(Object.keys(schema.marks).sort()).toEqual(["bold", "italic", "link"]);
});
it("reads_h1_as_a_heading", () => {
  const rules = schema.nodes.heading.spec.parseDOM!.map(({ tag, attrs }) => [tag, attrs?.level]);
  expect(rules).toEqual([
    ["h1", 2],
    ["h2", 2],
    ["h3", 3],
  ]);
});
it.each([
  ["# ", 2],
  ["## ", 3],
  ["### ", undefined],
  ["a # ", undefined],
])("heading_shortcut: %j", (typed, level) => {
  expect(HEADING_SHORTCUTS.find(({ find }) => find.test(typed))?.level).toBe(level);
});
```

- [ ] **Step 2: Run `yarn test`.** Expected: FAIL in these tests.

- [ ] **Step 3: Change `packages/blocks`.** Add the heading to the schema, the view and `isEmptyRichText`. A heading without content gets `[]`, and its view keeps its line with `<br />`, as a paragraph does. Remove `heading` from the text block. In `textBlock.module.css`, headings in `.body` use `--site-font-heading`, and `.body` gets `white-space: pre-wrap`, because the editor keeps each space.

- [ ] **Step 4: Change the extensions.** Add `@tiptap/extension-heading` `3.35.3`. Extend `Heading` with levels 2 and 3, the parse rules of the test, and one `textblockTypeInputRule` for each entry of `HEADING_SHORTCUTS`.

- [ ] **Step 5: Keep the old form in operation.** Remove the "Heading (optional)" field from `TextBlockForm`. Add `<RichTextEditor.H2 />` and `<RichTextEditor.H3 />` to the toolbar in `RichTextInput`. Task 4 deletes these files.

- [ ] **Step 6: Change the other tests.** A test helper that made `{ heading }` now makes a body with one level 2 heading node. Keep what each test proves.

- [ ] **Step 7: Run `yarn install && yarn typecheck && yarn test && yarn build`.** Expected: PASS.

- [ ] **Step 8: Commit** `feat(blocks): make a text block one formatted text`

### Task 2: Edits and messages

**Files:**

- Modify: `apps/app/src/site/draft.ts`, `apps/app/src/preview/message.ts`, `apps/app/src/site/SitePreview.tsx`, `apps/app/src/site/SiteEditor.tsx`
- Test: `draft.test.ts`, `message.test.ts`

**Interfaces:**

- Consumes: `renamePage` from `site/pages.ts`
- Produces in `draft.ts`:

```ts
export type PageEdit = { pageId: string } & (
  | { kind: "content"; id: string; changes: Record<string, unknown> }
  | { kind: "add"; id: string; afterId: string | null } // `null` adds at the end
  | { kind: "move"; id: string; overId: string }
  | { kind: "remove"; id: string }
  | { kind: "title"; title: string }
);
export function applyPageEdit(document: SiteDocument, edit: PageEdit): SiteDocument;
// `addTextBlock` gets a fourth parameter: `afterId: string | null = null`.
```

- Produces in `message.ts`:

```ts
export type PreviewMode = "edit" | "view";
export type PreviewContent = {
  name: string;
  document: SiteDocument;
  pageId: string;
  mode: PreviewMode;
  /** The number of edits that the builder received from this frame. */
  received: number;
};
export function editMessage(edit: PageEdit): { type: "dearest:preview-edit"; edit: PageEdit };
export function readEditMessage(data: unknown): PageEdit | null;
export function hasAllEdits(content: PreviewContent, sent: number): boolean;
```

- Produces: `SitePreview` gets the prop `onEdit: (edit: PageEdit) => void`

- [ ] **Step 1: Write the failing tests**

```ts
// draft.test.ts
it("adds_a_block_after_a_block", () => {
  expect(ids(addTextBlock(makeDocument(), "home", "d", "a"))).toEqual(["a", "d", "b", "c"]);
  expect(ids(addTextBlock(makeDocument(), "home", "d"))).toEqual(["a", "b", "c", "d"]);
  // The other block can be gone. The new block must not be lost.
  expect(ids(addTextBlock(makeDocument(), "home", "d", "x"))).toEqual(["a", "b", "c", "d"]);
});

it("applies_each_kind_of_edit", () => {
  const input = makeDocument();
  const apply = (edit: PageEdit) => applyPageEdit(input, edit);
  expect(ids(apply({ kind: "add", pageId: "home", id: "d", afterId: "b" }))).toEqual([
    "a",
    "b",
    "d",
    "c",
  ]);
  expect(ids(apply({ kind: "move", pageId: "home", id: "a", overId: "c" }))).toEqual([
    "b",
    "c",
    "a",
  ]);
  expect(ids(apply({ kind: "remove", pageId: "home", id: "b" }))).toEqual(["a", "c"]);
  expect(apply({ kind: "title", pageId: "travel", title: "Stay" }).pages[2].title).toBe("Stay");
  const changed = apply({ kind: "content", pageId: "home", id: "a", changes: { body: 1 } });
  expect(homeBlocks(changed)[0].content).toEqual({ ...first.content, body: 1 });
});

it.each<PageEdit>([
  { kind: "content", pageId: "home", id: "x", changes: {} },
  { kind: "content", pageId: "x", id: "a", changes: {} },
  { kind: "move", pageId: "home", id: "a", overId: "x" },
  { kind: "remove", pageId: "home", id: "x" },
  { kind: "title", pageId: "home", title: "New" },
  { kind: "title", pageId: "travel", title: " " },
])("ignores_an_edit_with_no_target: %j", (edit) => {
  const input = makeDocument();
  expect(applyPageEdit(input, edit)).toBe(input);
});

// message.test.ts
const edits: PageEdit[] = [
  { kind: "content", pageId: "p", id: "a", changes: { body: { type: "doc" } } },
  { kind: "add", pageId: "p", id: "a", afterId: null },
  { kind: "add", pageId: "p", id: "a", afterId: "b" },
  { kind: "move", pageId: "p", id: "a", overId: "b" },
  { kind: "remove", pageId: "p", id: "a" },
  { kind: "title", pageId: "p", title: "Stay" },
];
it.each(edits)("reads_an_edit: %j", (edit) => {
  expect(readEditMessage(structuredClone(editMessage(edit)))).toEqual(edit);
});
it.each([
  null,
  "text",
  { type: "other", edit: edits[4] },
  { type: "dearest:preview-edit" },
  { type: "dearest:preview-edit", edit: { kind: "other", pageId: "p", id: "a" } },
  { type: "dearest:preview-edit", edit: { kind: "remove", id: "a" } },
  { type: "dearest:preview-edit", edit: { kind: "move", pageId: "p", id: "a" } },
  { type: "dearest:preview-edit", edit: { kind: "add", pageId: "p", id: "a" } },
  { type: "dearest:preview-edit", edit: { kind: "content", pageId: "p", id: "a", changes: [] } },
  { type: "dearest:preview-edit", edit: { kind: "title", pageId: "p", title: 7 } },
])("ignores_a_bad_edit: %j", (data) => {
  expect(readEditMessage(data)).toBeNull();
});
it("accepts_only_a_document_with_all_edits", () => {
  const content = { name: "A", document, pageId: "p", mode: "edit" as const, received: 2 };
  expect(hasAllEdits(content, 3)).toBe(false);
  expect(hasAllEdits(content, 2)).toBe(true);
});
```

Add `mode` and `received` to the old `readPreviewMessage` tests. A bad `mode`, or a `received` that is not a number, gives `null`.

- [ ] **Step 2: Run `yarn workspace @dearest/app test`.** Expected: FAIL.

- [ ] **Step 3: Implement the functions.** `applyPageEdit` calls the functions that exist in `draft.ts` and `pages.ts`.

- [ ] **Step 4: Connect the builder.** `SitePreview` keeps `received` in state. Each valid edit message calls `onEdit` and adds 1. The builder must answer each edit, also one with no effect, so `received` is a dependency of the send effect. The `load` event of the iframe sets `received` to 0 and always sends the content. `mode` is `"view"` in this task. Task 3 changes it to `"edit"`. `PagesEditor` passes `onEdit={(change) => edit((current) => applyPageEdit(current, change))}`.

- [ ] **Step 5: Run `yarn typecheck && yarn test`.** Expected: PASS.

- [ ] **Step 6: Commit** `feat(app): send page edits from the preview to the builder`

### Task 3: Type on the page

**Files:**

- Modify: `packages/blocks/src/SitePage.tsx`, `GatePage.tsx`, `textBlock.module.css`, `apps/app/src/preview/main.tsx`
- Create: `apps/app/src/preview/EditedPage.tsx`, `EditableBlocks.tsx`, `PageTitleInput.tsx`, `TextBlockEditor.tsx`, `blockEditors.ts`, `edit.module.css`, `title.ts`
- Test: `SitePage.test.tsx`, `GatePage.test.tsx`, `apps/app/src/preview/title.test.ts`

**Interfaces:**

- Consumes: `TextSection`, `PageEdit`, `applyPageEdit`, `editMessage`, `hasAllEdits`
- Produces: `SitePage` gets `editing?: { title: ReactNode; blocks: ReactNode }`. `GatePage` gets `editing?: { blocks: ReactNode }`. The parts replace the text of the page title and the list of blocks.
- Produces: `EditedPage({ content, onEdit }: { content: PreviewContent; onEdit: (edit: PageEdit) => void })`
- Produces: `EditableBlocks({ page, onEdit }: { page: SitePageData; onEdit: (edit: PageEdit) => void })`
- Produces in `blockEditors.ts`:

```ts
export type BlockEditorProps<Content> = {
  content: Content; // only the first value. The editor then owns its content.
  label: string; // for example "Text block 2"
  autoFocus: boolean;
  onChange: (changes: Partial<Content>) => void;
};
/** The key is the block type. `name` is the text in the labels. */
export const blockEditors: {
  text: { name: "text block"; Editor: ComponentType<BlockEditorProps<TextContent>> };
};
```

- Produces: `pageTitleText(value: string): string` in `title.ts`

- [ ] **Step 1: Write the failing tests**

```tsx
// SitePage.test.tsx
it("shows_the_edit_parts", () => {
  const document = { schemaVersion: 1 as const, pages: [home, travel] };
  const html = renderToStaticMarkup(
    <SitePage
      name="A"
      document={document}
      page={travel}
      hrefOf={hrefOf}
      editing={{ title: <i>title</i>, blocks: <b>blocks</b> }}
    />,
  );
  expect(h1Of(html)).toEqual(["<i>title</i>"]);
  expect(html).toContain("<b>blocks</b></main>");
});
// GatePage.test.tsx: `editing={{ blocks: <b>blocks</b> }}` puts "<b>blocks</b><form" in the page.

// title.test.ts
it.each([
  ["Travel", "Travel"],
  ["By\ncar", "By car"],
  ["By\r\n\r\ncar", "By car"],
  // A space at the end stays, because the couple can type the next word.
  ["By ", "By "],
])("page_title_is_one_line: %j", (typed, title) => {
  expect(pageTitleText(typed)).toBe(title);
});
```

- [ ] **Step 2: Run `yarn test`.** Expected: FAIL.

- [ ] **Step 3: Add the edit parts to `SitePage` and `GatePage`.**

- [ ] **Step 4: Make the state in `main.tsx`.** Keep `shown: PreviewContent` and `sent: number` in the module. A message from the builder replaces `shown` only if `hasAllEdits` is true. `onEdit` changes `shown.document` with `applyPageEdit`, adds 1 to `sent`, posts `editMessage(edit)` to the parent and renders. In the mode `"view"`, render the same tree as now. In the mode `"edit"`, render `EditedPage` with the page ID as the key.

- [ ] **Step 5: Write `PageTitleInput({ title, onChange })`.** It is a `<textarea rows={1} maxLength={60} aria-label="Page title">` that has the font, the alignment and the height of the `h1`. A hidden copy of the text in the same grid cell gives the height. It keeps its own text. A value with text goes to `onChange`. Enter makes no line break. If the couple leaves it empty, it gets back the title that it had at the focus. Use the `windowLeft` rule of `PageSettings.tsx` for this.

- [ ] **Step 6: Write `TextBlockEditor`.** It is `useEditor` with `extensions` and `EditorContent` in a `TextSection`. The editor element has `role="textbox"`, `aria-multiline="true"` and `aria-label={label}`. An empty editor shows "Write something…" with a CSS `::before`, which has no effect on the layout. `EditableBlocks` renders each block with its editor and the block ID as the key. A block that `parseBlock` rejects shows "This block cannot be edited here. Guests do not see it."

- [ ] **Step 7: Make the text position the same.** The editor puts a `<p>` in each list item. Add `.body li > p:only-child { margin: 0; }` to `textBlock.module.css`. Set `white-space: pre-wrap` on the editor element, because ProseMirror uses `break-spaces`.

- [ ] **Step 8: Run `yarn typecheck && yarn test`.** Expected: PASS.

- [ ] **Step 9: Change `mode` to `"edit"` in `SitePreview`, and check in the browser.** Make a page with headings, paragraphs, a list with one long item, and an empty paragraph between two texts.
  - Type fast for 10 seconds. The cursor stays in its place, and the status goes to "Saved". Load the page again: all the text is there.
  - In the console of the iframe, run this in the two modes. The two results must be equal.

```js
[...document.querySelectorAll("section :is(h2, h3, p, li)")]
  .filter((element) => !element.matches("li > p"))
  .map((element) => Math.round(element.getBoundingClientRect().top + scrollY));
```

- The block forms in the panel do not show new text from the page. Task 4 removes them.

- [ ] **Step 10: Commit** `feat(app): type on the page of the website`

### Task 4: Add, move and remove blocks on the page

**Files:**

- Create: `apps/app/src/preview/BlockControls.tsx`
- Modify: `EditableBlocks.tsx`, `edit.module.css`, `main.tsx`, `apps/app/src/site/SortableList.tsx`, `SiteEditor.tsx`, `App.tsx`, `package.json`
- Delete: `apps/app/src/site/BlockCard.tsx`, `TextBlockForm.tsx`, `RichTextInput.tsx`, and the dependency `@mantine/tiptap` with its CSS import

**Interfaces:**

- Consumes: `isEmptyBlock`, `blockEditors`, `SortableList`
- Produces: `BlockControls({ label, handleRef, handleProps, canMoveUp, canMoveDown, onAdd, onMoveUp, onMoveDown, onRemove })`
- Produces: `SortableList` gets `handleHasMenu?: boolean`

- [ ] **Step 1: Let one handle drag and open a menu.** With `handleHasMenu`, the pointer sensor starts after 5 px (`activationConstraint: { distance: 5 }`). The keyboard sensor starts with Space only and ends with Space or Enter. Thus a click or Enter opens the menu. The other lists do not change.

- [ ] **Step 2: Write `BlockControls`.** The "+" button has the name "Add text below" and the handle has the name "Move or change text block 2". The menu has `role="menu"` with "Move up", "Move down" and "Remove". The arrow keys move in it. Escape closes it and gives the focus back to the handle. A click outside and a `blur` of the window also close it. "Move up" is disabled for the first block, and "Move down" for the last block.

- [ ] **Step 3: Put the controls at the block.** They have an absolute position, so the text does not move. From `min-width: 48rem`, they are at the left of the text. Below that width, they are above the block and touch its top edge, so the pointer can go to them. They show for a block with the pointer (only in `@media (hover: hover)`), with the focus, or with an open menu.

- [ ] **Step 4: Connect the edits in `EditableBlocks`.**
  - "+" makes the ID with `crypto.randomUUID()`, sends `add`, and the new block gets the focus.
  - "Move up" and "Move down" send `move` with the ID of the block at that side. The focus stays on the handle. A live region says "Text block 2 is now at position 1."
  - "Remove" asks `Remove this text block?` if `isEmptyBlock` is false. For a block that the builder cannot read, it asks `Remove this block?`. After it, the focus goes to the next block, or to the block before, or to "Start to write".
  - A page with no blocks shows the button "Start to write", which sends `add` with `afterId: null`.

- [ ] **Step 5: Stop a drag before the page changes.** The keyboard sensor listens on the document of the frame. In `main.tsx`, if a drag is active and the page ID or the mode changes, send `new Event("resize")` to the window of the frame before the render. `cancelDrag` in `SiteEditor.tsx` stays for the page list.

- [ ] **Step 6: Remove the forms.** Delete the block list, "Add text" and `newBlockId` from `SiteEditor.tsx`. Delete the three files, the dependency and the CSS import. Run `rg -n "mantine/tiptap|BlockCard|RichTextInput|TextBlockForm" apps`. Expected: no match.

- [ ] **Step 7: Run `yarn install && yarn typecheck && yarn test && yarn build`.** Expected: PASS.

- [ ] **Step 8: Check in the browser.** Do each action with the pointer, then with only the keyboard. Drag a tall block past a short block, and drop it outside the frame. Pick up a block with Space, then click a page in the panel and press Space: no block moves. Remove the last block. Do the same on the password page.

- [ ] **Step 9: Commit** `feat(app): add, move and remove blocks on the page`

### Task 5: The format toolbar

**Files:**

- Create: `apps/app/src/preview/FormatToolbar.tsx`, `apps/app/src/preview/lineFormat.ts`
- Modify: `TextBlockEditor.tsx`, `edit.module.css`, `apps/app/package.json`
- Test: `apps/app/src/preview/lineFormat.test.ts`

**Interfaces:**

- Produces: `type LineFormat = "text" | "heading" | "subheading"`
- Produces: `lineFormat(state: EditorState): LineFormat` gives the format of the line where the selection starts
- Produces: `setLineFormat(editor: Editor, format: LineFormat): boolean`
- Produces: `FormatToolbar({ editor }: { editor: Editor })`

- [ ] **Step 1: Write the failing tests.** Make an `Editor` with `element: null`, as `pasteOnSelection` does.

```ts
it.each(["text", "heading", "subheading"] as const)("sets_the_line_format: %s", (format) => {
  const editor = makeEditor({ type: "paragraph", content: [{ type: "text", text: "a" }] });
  setLineFormat(editor, format);
  expect(lineFormat(editor.state)).toBe(format);
});
it("makes_a_heading_from_a_list_item", () => {
  const editor = makeEditor({
    type: "bulletList",
    content: [
      {
        type: "listItem",
        content: [{ type: "paragraph", content: [{ type: "text", text: "a" }] }],
      },
    ],
  });
  setLineFormat(editor, "heading");
  expect(editor.getJSON().content?.[0].type).toBe("heading");
});
```

- [ ] **Step 2: Run `yarn workspace @dearest/app test`.** Expected: FAIL.

- [ ] **Step 3: Implement `lineFormat.ts`.** `setLineFormat` uses `clearNodes()` first, because a list item accepts only a paragraph.

- [ ] **Step 4: Write `FormatToolbar`.** `role="toolbar"`, name "Text format". It has a `<select aria-label="Line format">` with "Text", "Heading" and "Subheading", then buttons with the names "Bold", "Italic", "Link", "Bullet list" and "Numbered list". Each button has `aria-pressed`. A press of a button must not remove the selection. "Link" changes the toolbar to a form with the field "Link address", "Apply" and "Remove link". It starts with the address of the link at the selection. If `normalizeHref` gives `null`, the form shows "Enter a web address or an email address." Escape closes the form and gives the focus back to the text.

- [ ] **Step 5: Show the toolbar.** Add `@tiptap/extension-bubble-menu` `3.35.3`. With a mouse, use `BubbleMenu` from `@tiptap/react/menus`, for a selection that is not empty. With `matchMedia("(pointer: coarse)")`, show the toolbar for the block that has the focus, above the block and in one row with the block controls. This row scrolls to the side if it is too wide. It does not move the text.

- [ ] **Step 6: Run `yarn typecheck && yarn test && yarn build`.** Expected: PASS.

- [ ] **Step 7: Check in the browser.** Use each format with the pointer and with only the keyboard. Make, change and remove a link. Try `javascript:alert(1)` as a link: the form shows the error. Paste a page from Google Docs with a table and an image. Then publish, and open the guest page: the text and the formats are the same.

- [ ] **Step 8: Commit** `feat(app): format text on the page`

### Task 6: The page, the panel and the widths

**Files:**

- Modify: `apps/app/src/site/previewSize.ts`, `SitePreview.tsx`, `SitePreview.module.css`, `SiteEditor.tsx`, `SiteEditor.module.css`, `PageSettings.tsx`, `README.md`
- Test: `previewSize.test.ts`

**Interfaces:**

- Produces: `type PreviewDevice = "fit" | "phone" | "tablet" | "desktop"` and `previewWidth(device: PreviewDevice, available: number): number`
- Produces: `SitePreview` gets `locked: boolean`. The mode is `"view"` if `locked` is true or if the "Preview" switch is on. If not, it is `"edit"`.

- [ ] **Step 1: Write the failing test**

```ts
it.each([
  ["fit", 912, 912],
  ["phone", 912, 390],
  ["tablet", 912, 768],
  ["desktop", 912, 1280],
] as const)("gives %s in a space of %d px the width %d", (device, available, width) => {
  expect(previewWidth(device, available)).toBe(width);
});
```

- [ ] **Step 2: Run `yarn workspace @dearest/app test`.** Expected: FAIL.

- [ ] **Step 3: Change `SitePreview`.** The first width is "Fit", and it is the default. A `Switch` with the label "Preview" is at the right of the widths. Below the `lg` breakpoint, the width control does not show and the width is always "Fit". The iframe title becomes "Website page".

- [ ] **Step 4: Change the panel.**
  - `PageSettings` loses the "Page name" field. The link field stays.
  - The "Pages" tab keeps the page list, the title, the notes about the password page, the link field and "Remove page". A conflict disables them, as now.
  - `SitePreview` gets `locked={conflict}`.
  - The bar shows on all three tabs. Remove its `display` rule and the comment above it.

- [ ] **Step 5: Change the narrow screen.** The switch has the values "Page" and "Panel", and "Page" is the default. It shows on all three tabs. Change `data-view` in the CSS to agree. The page uses the height between the header and the bar.

- [ ] **Step 6: Change the README.** The website row says that the couple edits on the page. The `site/` line says that `draft.ts` applies the page edits. The `preview/` line says that the framed page is the editor and does not use Mantine.

- [ ] **Step 7: Run `yarn fmt && yarn typecheck && yarn test && yarn build`.** Expected: PASS. Then run `rg -l "ProseMirror|dnd-kit" apps/sites/dist`. Expected: no match. In `apps/app/dist/preview.html`, no stylesheet or script contains `--mantine-`.

- [ ] **Step 8: Check in the browser, at 1440 px and at 375 px.**
  - Type, then change the tab, the page and the width at once. No text is lost.
  - Turn on "Preview": no control and no hint shows, and the page is the same as the guest page.
  - Open the website in two windows and edit in the two. The second window shows "Someone else changed the website" on each tab, and its page is not editable. "Load the latest version" makes it editable.
  - Stop the API and type with the "Settings" tab open. "Could not save the changes" shows.
  - At 375 px, "Page" shows first, and the toolbar and the controls do not go off the screen.

- [ ] **Step 9: Commit** `feat(app): make the page the main part of the website editor`
