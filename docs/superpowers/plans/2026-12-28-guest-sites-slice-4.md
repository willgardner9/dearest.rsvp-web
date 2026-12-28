# Pages (Guest Sites Slice 4) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Couples add, rename, remove and reorder pages, and guests get navigation and one link for each page.

**Architecture:** `packages/blocks` decides which pages guests can see (`sitePages`) and renders the navigation in `<SitePage>`. `apps/sites` adds the route `/to/:slug/:page`. The editor keeps the selected page as state, and each draft function takes a page ID. The preview gets the page ID, and it sends a message back when the couple clicks a page link.

**Tech Stack:** Node 24, yarn 4, Vite+ 1.0.0, TypeScript 7.0.2, React 19.3.1, Hono, Mantine 9.9.0, dnd-kit. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-28-site-pages-design.md`. The parent spec is `docs/superpowers/specs/2026-11-26-guest-sites-design.md`.

## Global Constraints

- No API change and no new dependencies.
- A guest page ships 0 KB of JavaScript. `packages/blocks` does not import Mantine or Tiptap.
- The gate page (`kind: "gate"`) never shows in the navigation, the editor, the preview or a guest response.
- A site with one page renders the same HTML in `<body>` as before.
- Edits copy each object that they change. Unknown fields stay in the document. An edit with no effect gives the same document object.
- The phone menu shows below `40rem` (640 px).
- A page slug has 1 to 63 characters and matches `/^[a-z0-9]+(-[a-z0-9]+)*$/`. Home has the slug `""`.
- UI text says "link", not "address".
- Write comments, documents, UI text and commit messages in Simplified Technical English: short sentences, active voice, simple tenses.
- Test names, file style and comments follow the files next to them. Tests import from `vite-plus/test`. The repository has no DOM tests.
- Run `yarn fmt` before each commit. `yarn typecheck`, `yarn test` and `yarn build` must pass at the root.

## Review Focus

- A page name with no Latin letters, for example `旅行`: the page gets the link `page`, and guests can open it. Task 2 tests it.
- Two pages with the same name: each page has a different link. Task 2 tests it.
- A very long page name: the link stays at 63 characters or less, also with a `-2` suffix. Task 2 tests it.
- A guest who opens a removed page with an old `If-None-Match`: the response is 404, not 304. Task 1 tests it.
- A preview message with the ID of an unknown page or the gate page: the preview shows Home. Task 3 tests it.

---

### Task 1: Pages and navigation on the guest site

**Files:**

- Modify: `packages/blocks/src/document.ts`, `packages/blocks/src/index.ts`, `packages/blocks/src/SitePage.tsx`, `packages/blocks/src/SitePage.module.css`, `apps/sites/src/app.tsx`, `apps/sites/src/pages.tsx`
- Modify, so that it compiles: `apps/app/src/preview/main.tsx` (pass `hrefOf={(page) => `#${page.id}`}`), and the callers of `homePage` in `apps/app/src/site/` (use `findPage(document, "")`)
- Test: `packages/blocks/src/document.test.ts`, `packages/blocks/src/SitePage.test.tsx`, `apps/sites/src/app.test.ts`

**Interfaces:**

- Produces, from `@dearest/blocks`:
  - `isPageSlug(text: string): boolean`: the slug rule of the Global Constraints. `""` gives false.
  - `sitePages(document: SiteDocument): SitePageData[]`: the pages that guests can open, in navigation order. Home is first, wherever it is in the document. It leaves out each `gate` page, each page with a slug that is not valid, and each later page with a slug that an earlier page has. It gives the original page objects.
  - `findPage(document: SiteDocument, slug: string): SitePageData | undefined`: a search in `sitePages`. It replaces `homePage`. Delete `homePage`.
  - `SitePage(props: { name: string; document: SiteDocument; page: SitePageData | undefined; hrefOf: (page: SitePageData) => string })`

- [ ] **Step 1: Write the failing tests for `document.ts`.** Replace the `homePage` tests.

```ts
const page = (id: string, slug: string, kind = "page") => ({
  id,
  kind,
  slug,
  title: id,
  blocks: [],
});
const documentOf = (...pages: SiteDocument["pages"]): SiteDocument => ({ schemaVersion: 1, pages });
const ids = (document: SiteDocument) => sitePages(document).map(({ id }) => id);

it("site_pages_puts_home_first_and_keeps_the_order", () => {
  expect(ids(documentOf(page("b", "b"), page("home", ""), page("a", "a")))).toEqual([
    "home",
    "b",
    "a",
  ]);
});
it("site_pages_leaves_out_pages_that_guests_cannot_open", () => {
  const document = documentOf(
    page("gate", "_gate", "gate"),
    page("open-gate", "welcome", "gate"),
    page("empty-gate", "", "gate"),
    page("home", ""),
    page("bad", "Bad Slug"),
    page("first", "travel"),
    page("second", "travel"),
  );
  expect(ids(document)).toEqual(["home", "first"]);
});
it("find_page_does_not_find_the_gate_page", () => {
  const home = page("home", "");
  const document = documentOf(page("gate", "welcome", "gate"), home);
  expect(findPage(document, "")).toBe(home);
  expect(findPage(document, "welcome")).toBeUndefined();
});
it.each([
  ["a", true],
  ["travel-2", true],
  ["a".repeat(63), true],
  ["", false],
  ["a".repeat(64), false],
  ["_gate", false],
  ["Travel", false],
  ["a--b", false],
  ["-a", false],
])("is_page_slug: %j", (slug, expected) => expect(isPageSlug(slug)).toBe(expected));
```

- [ ] **Step 2: Run them.** `yarn workspace @dearest/blocks test`. Expected: FAIL, `sitePages` does not exist.
- [ ] **Step 3: Implement the functions in `document.ts` and export them.** Expected: the tests pass.
- [ ] **Step 4: Write the failing tests for `SitePage`.** Keep the current tests, with `hrefOf` added. They prove that a site with one page does not change. New tests, with the pages Home (`""`), Travel (`travel`), a gate page, and `hrefOf={(page) => `/x/${page.slug}`}`:
  - `one_page_shows_no_navigation`: with a gate page and Home only, the HTML has no `<nav` and no `<header`.
  - `navigation_links_all_pages`: the HTML has `<nav aria-label="Pages"`, `href="/x/"` and `href="/x/travel"`, and it does not have the title of the gate page.
  - `marks_the_current_page`: on Travel, each link to `/x/travel` in the `nav` has `aria-current="page"`, and no link to `/x/` has it.
  - `home_has_the_names_as_the_h1`: exactly one `<h1`, and its text is `Alex &amp; Sam`.
  - `other_page_has_its_title_as_the_h1`: exactly one `<h1`, its text is `Travel`, and a link to `/x/` has the text `Alex &amp; Sam`.
- [ ] **Step 5: Implement `SitePage`.** If `sitePages(document)` has fewer than two pages, or `page` is `undefined`, render the current markup. If not, use this structure:

```
div.site
  header
    Home:   h1.title  name
    other:  p.title > a[href=Home]  name
    nav[aria-label="Pages"]
      details.menu > summary "Menu" + ul (all pages)
      ul.links (all pages)
  main
    other:  h1.pageTitle  page.title
    the blocks
```

CSS: `.links` has `display: none` below `40rem`, and `.menu` has `display: none` from `40rem`. Thus a screen reader gets one list. `.site:has(nav)` starts at the top, as `.site:has(section)` does, so the header does not move between pages. `summary` and each menu link are 44 px high or more. The current page has the accent colour and an underline. Long page names break. Use only the `--site-*` properties.

- [ ] **Step 6: Run the tests.** Expected: PASS.
- [ ] **Step 7: Write the failing tests for `app.tsx`.** Remove `GET /to/alex-and-sam/travel` from `subpage_gives_404`. Add, with a document that has Home, a Travel page (`travel`) and a gate page (slug `welcome`):
  - `shows_a_page`: `/to/alex-and-sam/travel` and `/to/alex-and-sam/travel/` give 200, `<title>Travel – Alex &amp; Sam</title>`, the Travel block, no Home block, no `<script`, `Cache-Control: no-cache` and an ETag. The navigation has `href="/to/alex-and-sam"` and `href="/to/alex-and-sam/travel"`.
  - `unknown_page_gives_404`: `nope`, `welcome`, and `travel` with `document: null` give 404 and no ETag.
  - `bad_page_slug_gives_404_without_a_fetch`: `_gate`, `_unlock`, `a%2Fb`, `a--b` and 64 letters.
  - `removed_page_gives_404_with_a_matching_etag`: send the ETag of Home as `If-None-Match` to `/to/alex-and-sam/nope`. Expected: 404.
  - `locked_site_hides_its_pages`: `password` and `pin` give 404 for `travel`, without `Alex` or `Travel` in the HTML.
  - `redirects_capital_letters_in_a_page_link`: `/to/Alex-And-Sam/Travel` and `/to/alex-and-sam/Travel` give 301 to `/to/alex-and-sam/travel`, without a fetch.
  - A matching ETag on `/to/alex-and-sam/travel` gives 304.
- [ ] **Step 8: Implement the route.** The two routes share one handler. Look for the page before the ETag check. The Home route with no valid document still shows the names. Rename `HomePage` in `pages.tsx` to `GuestPage` with the props `site`, `siteSlug`, `page` and `cssHref`. Update the WARNING comment at the top of `app.tsx`: a response shows only pages from `sitePages`. Change the 404 text to `Check the link in your invitation.` and its test.
- [ ] **Step 9: Check.** `yarn fmt && yarn typecheck && yarn test && yarn build`. Expected: all pass.
- [ ] **Step 10: Commit.** `feat(sites): show the pages of a site with navigation`

### Task 2: Edits of pages in the draft

**Files:**

- Create: `apps/app/src/site/pages.ts`
- Modify: `apps/app/src/site/draft.ts`, `apps/app/src/site/SiteEditor.tsx` (pass the ID of Home), `apps/app/src/slug.ts` and the callers of `weddingSlug`
- Test: `apps/app/src/site/pages.test.ts`, `apps/app/src/site/draft.test.ts`, `apps/app/src/slug.test.ts`

**Interfaces:**

- Consumes: `sitePages`, `findPage`, `isPageSlug` from `@dearest/blocks`.
- Produces, from `slug.ts`: `slugFromText(text: string): string`. It is `weddingSlug` with a new name and the same behaviour.
- Produces, from `draft.ts` (the page ID is new; a page that is not in `sitePages` gives the same document):
  - `addTextBlock(document, pageId: string, id: string)`
  - `updateBlockContent(document, pageId: string, id: string, changes)`
  - `removeBlock(document, pageId: string, id: string)`
  - `moveBlock(document, pageId: string, id: string, overId: string)`
- Produces, from `pages.ts` (each edit gives a `SiteDocument`):
  - `addPage(document, id: string, title: string)`: adds `{ id, kind: "page", slug, title: title.trim(), blocks: [] }` at the end. An empty title gives the same document.
  - `renamePage(document, id: string, title: string)`: saves the trimmed title. It does not change the slug.
  - `setPageSlug(document, id: string, slug: string)`: gives the same document if `pageSlugError` gives an error.
  - `removePage(document, id: string)`
  - `movePage(document, id: string, overId: string)`: moves the page to the position of the page `overId`.
  - `pageSlugError(document, id: string, slug: string): string | null`
  - All edits refuse Home, each gate page and an unknown ID: they give the same document. `movePage` also refuses them as `overId`.

- [ ] **Step 1: Write the failing tests** in `pages.test.ts`. Use a document like `makeDocument` in `draft.test.ts`, with unknown fields and the pages gate (`_gate`), home (`""`), travel (`travel`) and gifts (`gifts`). Test:

```ts
const added = (document: SiteDocument, title: string) =>
  addPage(document, "new", title).pages.at(-1)!;

it.each([
  ["Travel & Stay", "travel-and-stay"],
  ["Travel", "travel-2"],
  ["旅行", "page"],
  ["  Q&A  ", "q-and-a"],
  ["a".repeat(80), "a".repeat(63)],
])("add_page_makes_the_link: %s", (title, slug) => {
  expect(added(makeDocument(), title)).toEqual({
    id: "new",
    kind: "page",
    slug,
    title: title.trim(),
    blocks: [],
  });
});
it("add_page_uses_the_next_free_number", () => {
  const document = addPage(makeDocument(), "t2", "Travel");
  expect(added(document, "Travel").slug).toBe("travel-3");
});
it("a_long_link_with_a_number_stays_valid", () => {
  const document = addPage(makeDocument(), "long", "a".repeat(80));
  expect(added(document, "a".repeat(80)).slug).toBe(`${"a".repeat(61)}-2`);
});
it.each([
  ["travel", null], // its own link
  ["trip", null],
  ["gifts", "Another page uses this link. Choose a different one."],
  ["", "Enter a page link."],
  ["a".repeat(64), "Use 63 characters or less."],
  ["my trip", "Use letters a to z, numbers and single hyphens."],
])("page_slug_error: %j", (slug, error) => {
  expect(pageSlugError(makeDocument(), "travel", slug)).toBe(error);
});
```

Also test: a rename keeps the slug, the blocks and the unknown fields; an empty name gives the same document; `movePage` in the two directions; `removePage`; no edit changes its input; each edit gives the same object (`toBe`) for `home`, `gate` and `x`. A slug is in use if any page of the document has it, also a gate page.

- [ ] **Step 2: Change `draft.test.ts`.** Each call gets a page ID. `edits_change_only_the_home_page` becomes `edits_change_only_one_page` and runs for `home` and for `travel`. Add: the ID of the gate page and an unknown page ID give the same document.
- [ ] **Step 3: Run the tests.** `yarn workspace @dearest/app test`. Expected: FAIL.
- [ ] **Step 4: Implement.** `pageSlugError` checks in this order: empty, length, pattern, in use. Update the comments at the top of `draft.ts`.
- [ ] **Step 5: Check.** `yarn fmt && yarn typecheck && yarn test && yarn build`. Expected: all pass.
- [ ] **Step 6: Commit.** `feat(app): add the edits of the pages of a draft`

### Task 3: The preview shows the selected page

**Files:**

- Modify: `apps/app/src/preview/message.ts`, `apps/app/src/preview/main.tsx`, `apps/app/src/site/SitePreview.tsx`, `apps/app/src/site/SiteEditor.tsx`
- Test: `apps/app/src/preview/message.test.ts`

**Interfaces:**

- Consumes: `sitePages`, `findPage`, `SitePage` with `hrefOf`.
- Produces, from `message.ts`:
  - `type PreviewContent = { name: string; document: SiteDocument; pageId: string }`
  - `previewPage(content: PreviewContent): SitePageData | undefined`: the page `pageId` of `sitePages`, or else Home.
  - `selectMessage(pageId: string): { type: "dearest:preview-select"; pageId: string }`
  - `readSelectMessage(data: unknown): string | null`
- Produces: `SitePreview(props: { name: string; document: SiteDocument; pageId: string; onSelectPage: (pageId: string) => void })`

- [ ] **Step 1: Write the failing tests.** Add `pageId: "home"` to the good message and to the bad messages. Add a message without `pageId` and one with `pageId: 7` to the bad messages. Test `readSelectMessage` with a structured clone of `selectMessage("p1")` (gives `"p1"`), and with `null`, `"text"`, `{}`, a preview message and `pageId: 7` (each gives `null`). Test `previewPage`: a known ID gives that page; an unknown ID and the ID of a gate page give Home; a document with no pages gives `undefined`.
- [ ] **Step 2: Run them.** `yarn workspace @dearest/app test src/preview/message.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement `message.ts`.** Run the tests again. Expected: PASS.
- [ ] **Step 4: Change `preview/main.tsx`.**
  - Render `SitePage` with `key={page?.id}`, so the phone menu closes when the page changes. Scroll to the top when the page ID changes, and not after other edits.
  - One `click` listener on `document` finds the closest `a`. If its `href` attribute starts with `#`, call `preventDefault()` and send `selectMessage(id)` to `window.parent` with the target origin `window.location.origin`. Only page links have such an `href`, because `isSafeHref` rejects it in rich text. Check that with a read of `richText.ts`; if it is not true, stop and report it. All other links keep `target="_blank"` from `<base>`.
- [ ] **Step 5: Change `SitePreview`.** Send `pageId` with each message. Listen for `message` events on `window`, and remove the listener on unmount. Accept a message only if `event.origin` is `window.location.origin` and `event.source` is the `contentWindow` of the iframe. A new `onSelectPage` function must not send the draft again.
- [ ] **Step 6: Change `SiteEditor`.** Keep the selected page as state: `const [selectedId, setSelectedId] = useState<string | null>(null)`. The current page is the page of `sitePages(document)` with that ID, or else Home. All block edits use the current page. Pass `pageId` and `onSelectPage`. The title above the blocks shows the title of the current page. A page change sets `newBlockId` to `null`, so that no text field gets the focus.
- [ ] **Step 7: Check.** `yarn fmt && yarn typecheck && yarn test && yarn build`. Expected: all pass.
- [ ] **Step 8: Commit.** `feat(app): show the selected page in the preview`

### Task 4: The page folder in the editor

**Files:**

- Create: `apps/app/src/site/SortableList.tsx`, `apps/app/src/site/PageTree.tsx`, `apps/app/src/site/PageTree.module.css`, `apps/app/src/site/PageSettings.tsx`
- Modify: `apps/app/src/site/SiteEditor.tsx`, `apps/app/src/pages/WebsitePage.tsx`, `apps/app/src/api/errors.ts`, `apps/app/src/api/errors.test.ts`, `README.md`

**Interfaces:**

- Consumes: all of `pages.ts`, `sitePages`, `siteUrl` from `slug.ts`, and the `selectedId` state of Task 3.
- Produces:
  - `SortableList(props: { ids: string[]; onMove: (id: string, overId: string) => void; onDragging: (dragging: boolean) => void; children: ReactNode })`: the `DndContext`, the sensors and the `SortableContext` that `SiteEditor` has now. The block list and the page folder use it.
  - `PageTree(props: { folderName: string; pages: SitePageData[]; selectedId: string | undefined; disabled: boolean; onSelect: (id: string) => void; onAdd: (title: string) => void; onMove: (id: string, overId: string) => void; onDragging: (dragging: boolean) => void })`
  - `PageSettings(props: { page: SitePageData; siteSlug: string; slugError: (slug: string) => string | null; onRename: (title: string) => void; onSlugChange: (slug: string) => void })`

The repository has no DOM tests, so the type check and the browser check prove this task.

- [ ] **Step 1: Move the drag code to `SortableList`.** The block drag must work as before, also over the preview.
- [ ] **Step 2: Make `PageTree`.** It is a bordered panel, and it looks like a file explorer:
  - The first row shows `FolderOpenIcon` and `folderName` (the wedding name). It is not a button.
  - Below it, a `ul` with an indent and tree lines (a vertical line with a short branch to each row, made with CSS borders). Home has `HouseIcon`. Each other page has `FileTextIcon`.
  - Each row is a Mantine `UnstyledButton` with the page title. The selected row has a filled background and `aria-current="true"`. A long title ends with an ellipsis. Rows are 36 px high or more.
  - Each page except Home has a drag handle at the right: an `ActionIcon` with `DotsSixVerticalIcon` and `aria-label="Move the page <title>"`, with the same `useSortable` use as `BlockCard`. Home is not in the `SortableList`.
  - The last row is "Add page" with `PlusIcon`. A click replaces it with a form in the same row: a `TextInput` with the focus, `aria-label="Page name"`, `placeholder="Page name"` and `maxLength={60}`, and the buttons "Add" and "Cancel". Enter adds the page. Escape and "Cancel" close the form. An empty name shows the error "Enter a page name." and does not close the form.
  - `disabled` turns off the add, the move and the handle. The couple can still select a page.
- [ ] **Step 3: Make `PageSettings`.** Two `TextInput` fields with local state, because a bad value stays in the field and not in the draft:
  - "Page name" (`maxLength={60}`): each change with text calls `onRename`. An empty name shows "Enter a page name.".
  - "Page link": trim the value and make it lower case, then check it with `slugError`. A good value calls `onSlugChange`. A bad value shows the error. The description is `Links you already sent to this page will stop working.` Below the field, dimmed text shows the full link of the saved value: `siteUrl(siteSlug)`, `/` and `page.slug`. It breaks on a narrow screen.
- [ ] **Step 4: Change `SiteEditor`.** The order in `.blocks` is: `PageTree`, the title of the page, `PageSettings` (not for Home), the block list, and a row with "Add text" and "Remove page" (not for Home; `variant="subtle"`, `color="red"`).
  - `PageSettings` has `key={page.id}`.
  - A new page gets `crypto.randomUUID()` as its ID, and the editor selects it.
  - "Remove page" asks `window.confirm('Remove the page "<title>" and its text?')` if the page has blocks. Then the editor selects Home.
  - The empty text is "Your home page shows only your names. Add text to tell guests more." on Home, and "This page is empty. Add text to tell guests more." on other pages.
  - A conflict disables the edits, but not the selection of a page.
  - The editor keeps an old copy of `site`. Pass the current slug from `WebsitePage` data to `PageSettings`, so the full link is correct after a change of the website link.
  - Rename `HomePageEditor` to `PagesEditor`.
- [ ] **Step 5: Change the text.** `WebsitePage`: "Website link", "Save link" and "Could not save the link". Rename `AddressForm` to `LinkForm`. `errors.ts`: `slug_taken: "Another wedding uses this link. Choose a different one."`, with its test.
- [ ] **Step 6: Update `README.md`.** The row of `/w/$tenantId/website` names the website link, the pages and their text blocks, the preview, and Publish. The `apps/sites/` line names `/to/<slug>` and `/to/<slug>/<page>`. The `apps/app/src/site/` line says that `pages.ts` edits the pages.
- [ ] **Step 7: Check.** `yarn fmt && yarn typecheck && yarn test && yarn build`. Expected: all pass.
- [ ] **Step 8: Commit.** `feat(app): edit the pages of a website in a folder view`

## Final check in the browser

The controller does these checks with a local API, after the four tasks.

1. Add, rename, move (pointer and keyboard) and remove a page. The preview follows each edit.
2. A click on a page in the preview navigation selects it in the editor. A text link opens a new tab.
3. Publish. The guest pages, the menu at 390 px and the links at 768 px work, and no page loads JavaScript.
4. A site with one page looks the same as on `main`.
5. The editor at 375 px has no sideways scroll, and "Publish" stays in view.
