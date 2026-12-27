# Text Block and Publish (Guest Sites Slice 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A couple adds, edits, removes and reorders Text blocks on the home page, and publishes. Guests then see the change.

**Architecture:** The API gets a draft save with a version check, and a publish endpoint. A new package, `packages/blocks`, holds the document schemas, the Text block and `<SitePage>`. `apps/sites` renders the published document with that package. The builder edits the draft in memory, saves it automatically, and publishes on request.

**Tech Stack:** Rust 2024, axum 0.8, SeaORM 2, Postgres 18, utoipa 6. Node 24, yarn 4.18.1, Vite+ 1.0.0, TypeScript 7.0.2, React 19.3.1, Mantine 9.9.0. New: Valibot 1.6.0, Tiptap 3.35.3, `@mantine/tiptap` 9.9.0, `@dnd-kit/core` 6.3.1, `@dnd-kit/sortable` 10.0.0, `@dnd-kit/utilities` 3.2.2.

**Spec:** `docs/superpowers/specs/2026-11-26-guest-sites-design.md` (in `dearest.rsvp-web`). Read "Block library", "Changes to a block: add only", "Site document", "Data and API", "Guest site", "Builder" and slice 2 in "Delivery slices".

**Repositories:** Task 1 changes `../dearest.rsvp-api`. Tasks 2 to 6 change `dearest.rsvp-web`.

## Decisions in this plan

The spec leaves these points open, or this plan changes the spec. Check them before the work starts.

1. **Publish also has a version check.** The spec has this check only on the draft save. Without it, a member can publish the half-finished edit of a different member. The request sends `updated_at`, and the API returns `409` if the draft is different.
2. **The rich text format is a subset of the Tiptap JSON.** It has paragraphs, line breaks, bold, italic, links, and bullet and numbered lists. Lists do not nest. A Valibot schema checks it, and our own React component renders it. Guests do not download Tiptap.
3. **A link can use `https:`, `http:`, `mailto:` or `tel:` only.** The builder adds `https://` to an address such as `www.hotel.com`.
4. **The names stay at the top of the home page** as the `h1`. The heading of a Text block is an `h2`.
5. **A new Text block is empty.** Guests see nothing for an empty block.
6. **The builder saves 1 second after the last edit.** The builder also saves before the user leaves the page and before a publish.
7. **After a version conflict, the user loads the latest draft and loses the edits that are not saved.** The builder does not merge.
8. **A removed block has no undo.** The builder asks before it removes a block that has content.
9. **`apps/sites` changes from two builds to one build.** See "Facts from a trial run".
10. **The editor is on the Website page,** below the address form. It shows after the couple saves an address.

## Global Constraints

- Spec result for this slice: "The couple adds, edits, removes and reorders Text blocks on the home page, and publishes. Guests see the change."
- Do not make a preview, page editing, theme settings, the password gate or Open Graph tags. Do not show the gate page in the builder. Do not add a database migration: the `sites` table has all necessary columns.
- A guest page ships 0 KB of JavaScript. Guests do not download Mantine, Tiptap or builder code.
- `packages/blocks` does not import Mantine or Tiptap. A block component is a pure function of its props. It uses CSS modules, and it reads only `--site-*` custom properties for fonts and colours.
- Change a block's content by the add-only rule. Each field has a default in the schema.
- The builder must keep each field and each block that it does not know. Do not save the output of a strict schema as the document.
- The API validates only the size of a document (512 KB, that is 524288 bytes) and `schemaVersion`.
- `sites` skips a block that fails validation and logs an error. It does not fail the page. Do not write block content, a password or a response body to a log.
- Pin each new dependency to the exact version in "Tech Stack".
- In each repository, make a branch `feat/guest-sites-slice-2` from the latest `origin/main`. Make one pull request in each repository.
- Merge and deploy the API pull request first, then merge the web pull request soon. Until then, `yarn typecheck` on web `main` fails because of the new error codes.
- Before the API deploys, make the web client from a local API: `OPENAPI_URL=http://localhost:3000/openapi.json yarn api:generate`. Web CI passes only after the API deploys.
- Before each commit, run `cargo fmt --all` (API) or `yarn fmt` (web).
- API tests need Postgres: `docker compose up -d db`.

## Facts from a trial run (2026-12-28)

A trial used a scratch clone of the web repository.

- The slice 1 client build drops the CSS modules of a package. The bundler removes a CSS module if no code uses its class names. An entry that only imports `@dearest/blocks` makes a style sheet without the block styles.
- One server build with `build.ssrEmitAssets: true` keeps them. The class names in the HTML and in the CSS are equal. The manifest key is `src/server.ts`. Its `css` field has the style sheet, and its `file` field is `server.mjs`.
- `"types": ["vite-plus/client"]` in `tsconfig.json` gives the types for CSS imports. `apps/sites` compiles the source of the package, so it needs this type too.
- Tiptap 3 `StarterKit` with `trailingNode: false`, and with `ListItem.extend({ content: "paragraph" })` in place of its list item, gives the nodes and marks of decision 2. An empty paragraph has no `content` field.
- The Mantine link control calls `setLink` with the text that the user typed. It does not add `https://`.

## Review Focus

1. **A user pastes a `javascript:` link, or an old document has one.** The link never reaches the HTML. Test: Tasks 2 and 6.
2. **Two members edit at the same time.** No edit disappears without a message, and no member publishes text that they did not see. Test: Tasks 1 and 5.
3. **The user types during a save, or leaves the page before the save.** The last edit reaches the server. Test: Task 5.
4. **The connection fails during an edit.** The text stays on the screen, and "Try again" saves it. A failed background refresh does not remove the editor. Test: Task 5. Check: Task 6, step 6.
5. **Pasted text has a NUL character, or the document is too large.** Postgres rejects NUL in JSONB. The API gives a `4xx`, not a `500`. Test: Task 1.

## File structure

```text
dearest.rsvp-api/src/sites.rs           draft and publish handlers, document check
packages/blocks/src/
  index.ts                              public exports
  richText.ts, RichText.tsx             rich text schema, link check, renderer
  textBlock.tsx, textBlock.module.css   the Text block definition
  registry.ts                           block types, parseBlock
  document.ts                           SiteDocument schema, home page helper
  SitePage.tsx, SitePage.module.css     one full page
apps/app/src/site/
  draft.ts                              pure edits of the home page blocks
  draftSaver.ts                         autosave logic, no React
  linkHref.ts                           link text to a safe address
  useDraftEditor.ts                     React state for the two files above
  SiteEditor.tsx, BlockCard.tsx, TextBlockForm.tsx, RichTextInput.tsx
```

---

### Task 1: Draft save and publish (API)

**Files:**

- Modify: `src/sites.rs`, `src/dto.rs`, `src/error.rs`, `src/openapi.rs`, `README.md`
- Test: `tests/sites.rs`, `tests/internal.rs`, `tests/response_shapes.rs`

**Interfaces:**

- Produces:
  - `dto::Site` gets the field `draft: serde_json::Value`, with `#[schema(value_type = Object)]`. All responses that hold a `Site` have it.
  - `dto::SiteVersions { updated_at: DateTime<FixedOffset>, published_at: Option<DateTime<FixedOffset>> }`. `published_at` is required and nullable in the spec.
  - `PUT /tenants/{tenant_id}/site/draft`, operation `saveSiteDraft`, body `SiteDraftBody { draft: Object, updated_at: date-time }`, returns `200 SiteVersions`.
  - `POST /tenants/{tenant_id}/site/publish`, operation `publishSite`, body `PublishBody { updated_at: date-time }`, returns `200 SiteVersions`.
  - `AppError::DraftConflict`, wire code `draft_conflict`, status `409`.
  - `AppError::DocumentTooLarge`, wire code `document_too_large`, status `413`.
  - The two routes give `404 not_found` if the wedding has no site.

- [ ] **Step 1: Write the failing tests**

Unit tests in `src/sites.rs` for `fn check_document(document: &Value) -> AppResult<()>`:

| Test                             | Assert                                                                                                                              |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `accepts_the_default_document`   | `Ok`                                                                                                                                |
| `rejects_a_wrong_schema_version` | No version, `2`, `"1"`, and the documents `[]` and `null` each give `InvalidInput`                                                  |
| `accepts_the_size_limit`         | A document that serializes to 524288 bytes gives `Ok`. One more byte gives `DocumentTooLarge`                                       |
| `rejects_a_nul_character`        | `"\u{0}"` in a nested string value, and in a key, each give `InvalidInput`. The text `\\u0000` (a backslash and letters) gives `Ok` |

Integration tests in `tests/sites.rs`. Add the helpers `save_draft(app, cookie, tenant, draft, updated_at)` and `publish(app, cookie, tenant, updated_at)`.

| Test                                       | Assert                                                                                                                                                          |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `draft_save_changes_only_the_draft`        | `200`. `draft` is the new document, and `updated_at` is later. `published` and `published_at` do not change                                                     |
| `returned_version_works_for_the_next_save` | Save two times. The second save uses the `updated_at` text of the first response. Both give `200`                                                               |
| `old_version_gives_409`                    | A second save with the first `updated_at` and a different draft gives `409 draft_conflict`. The row does not change                                             |
| `same_draft_with_an_old_version_is_ok`     | A second save with the first `updated_at` and the same draft gives `200` and the current `updated_at`                                                           |
| `two_draft_saves_race`                     | `tokio::join!` of two drafts with one version. One `200` and one `409`                                                                                          |
| `publish_copies_the_draft`                 | `200`. `published == draft`, `published_at` is later than before, and `updated_at` does not change                                                              |
| `publish_with_an_old_version_gives_409`    | `409 draft_conflict`. `published` does not change                                                                                                               |
| `slug_change_keeps_the_version`            | Change the slug, then save a draft with the version from before the change. `200`                                                                               |
| `bad_document_is_rejected`                 | `schemaVersion: 2` gives `400`. A NUL character gives `400`. 524289 bytes give `413 document_too_large`. A body above 2 MB gives `400`. The row does not change |
| `draft_and_publish_without_a_site`         | `404 not_found`. No row                                                                                                                                         |

Add the two routes to `non_member_gets_404_on_site_routes` and `unverified_user_gets_403_on_site_routes`.

In `tests/internal.rs`, add `draft_is_private_until_publish`: after a draft save, the internal endpoint gives the old document. After a publish, it gives the new document.

In `tests/response_shapes.rs`, add `draft` to `get_site_body` and `update_site_settings_body` (redact the two page IDs), and add `save_site_draft_body` and `publish_site_body`: `{"updated_at", "published_at"}`.

In `src/openapi.rs`, add the routes and operation IDs to the two lists. Assert that `SiteVersions.published_at` is required and nullable, and that `Site.draft` has the type `object`. In `src/error.rs`, add the two codes to the wire test.

- [ ] **Step 2: Run the tests to make sure they fail**

Run: `cargo test`
Expected: a compile error for `check_document` and the new `AppError` variants.

- [ ] **Step 3: Implement**

Add `pub const MAX_DOCUMENT_BYTES: usize = 512 * 1024;`. Measure the bytes of the compact JSON text (`serde_json::to_vec`). Find NUL in the parsed values, not in the JSON text.

The two handlers use one transaction each:

1. Read the `sites` row with `LockType::Update`. No row gives `NotFound`.
2. Compare `updated_at` with the body. If they are different, return `DraftConflict`. Exception for the draft save: if the stored draft equals the sent draft, return the current versions. This makes a repeated request safe after a lost response.
3. Write, commit, and return the values that the database stored (`exec_with_returning` or `update` on the active model).

For the draft save, set `updated_at` to the later of `now` and the old `updated_at` plus 1 microsecond. For the publish, set `published_at` to the later of `now`, `updated_at`, and the old `published_at` plus 1 microsecond. So a version never repeats, also if the clock moves back. Postgres stores microseconds, so remove the nanoseconds first.

- [ ] **Step 4: Run the tests to make sure they pass**

Run: `cargo fmt --all --check`, `cargo clippy --workspace --all-targets -- -D warnings`, `cargo test --workspace`
Expected: no error and no failed test.

- [ ] **Step 5: Update the README and commit**

Add the two routes to the route table. Change the row of `GET .../site` to say that it holds the draft.

```bash
git add src tests README.md
git commit -m "feat: save and publish the draft of a site"
```

---

### Task 2: `packages/blocks`: schemas and the Text block (web)

**Files:**

- Create: `packages/blocks/package.json`, `packages/blocks/tsconfig.json`, and in `packages/blocks/src/`: `index.ts`, `richText.ts`, `RichText.tsx`, `textBlock.tsx`, `textBlock.module.css`, `registry.ts`, `document.ts`
- Test: `richText.test.tsx`, `textBlock.test.tsx`, `registry.test.ts`, `document.test.ts` in the same folder
- Delete: `packages/.gitkeep`

**Interfaces:**

- Produces, all exported from `@dearest/blocks`:

```ts
// richText.ts
export type Mark =
  { type: "bold" } | { type: "italic" } | { type: "link"; attrs: { href: string } };
export type Inline = { type: "text"; text: string; marks: Mark[] } | { type: "hardBreak" };
export type Paragraph = { type: "paragraph"; content: Inline[] };
export type ListItem = { type: "listItem"; content: Paragraph[] };
export type RichTextNode =
  | Paragraph
  | { type: "bulletList"; content: ListItem[] }
  | { type: "orderedList"; attrs: { start: number }; content: ListItem[] };
export type RichTextDoc = { type: "doc"; content: RichTextNode[] };
export const richTextSchema: v.GenericSchema<unknown, RichTextDoc>;
export function isSafeHref(href: string): boolean;
export function isEmptyRichText(doc: RichTextDoc): boolean;

// textBlock.tsx
export type TextContent = { heading: string; body: RichTextDoc };
export const textBlock: BlockDefinition<TextContent>; // type: "text"

// registry.ts
export type BlockDefinition<Content> = {
  type: string;
  schema: v.GenericSchema<unknown, Content>;
  defaults: Content;
  Component: (props: { content: Content }) => ReactNode;
  interactive?: boolean;
};
export type ParsedBlock = { id: string; type: "text"; content: TextContent };
export function parseBlock(block: SiteBlock): ParsedBlock | null;
export function renderBlock(block: ParsedBlock): ReactNode;

// document.ts
export type SiteBlock = { id: string; type: string; content: unknown };
export type SitePageData = {
  id: string;
  kind: string;
  slug: string;
  title: string;
  blocks: SiteBlock[];
};
export type SiteDocument = { schemaVersion: 1; pages: SitePageData[] };
export function parseDocument(raw: unknown): SiteDocument | null;
export function homePage(document: SiteDocument): SitePageData | undefined;
```

`package.json`: name `@dearest/blocks`, private, `"type": "module"`, `"exports": { ".": "./src/index.ts" }`, scripts `typecheck` (`tsc --noEmit`) and `test` (`vp test run`), no `build` script. Dependencies: `react`, `valibot`. Development dependencies: as in `apps/sites`, without `@types/node`. Copy `apps/sites/tsconfig.json`, and set `"types": ["vite-plus/client"]`.

- [ ] **Step 1: Write the failing tests**

Render with `renderToStaticMarkup`.

`richText.test.tsx`:

- `is_safe_href`: true for `https://a.com`, `http://a.com`, `HTTPS://A.COM`, `mailto:a@b.com`, `tel:+441234`. False for `javascript:alert(1)`, `JaVaScRiPt:alert(1)`, `" javascript:alert(1)"`, `"java\nscript:alert(1)"`, `data:text/html,x`, `//a.com`, `/a`, `www.a.com`, `""`.
- `parses_tiptap_json`: the schema accepts a bold and italic text, a link with the extra attributes `target`, `rel` and `class`, a list with `{ "start": 3, "type": null }`, a hard break, and a paragraph with no `content`. The output has only the fields of the types above. A missing `marks` or `content` gives `[]`, and a missing `start` gives `1`.
- `rejects_unknown_input`: an unknown node type, an unknown mark, a link with `javascript:alert(1)`, a list in a list item, and `"text"` each fail.
- `renders_each_node`: exact HTML for a document with `<p>`, `<strong>`, `<em>`, `<a href="https://a.com" rel="nofollow">`, `<br/>`, `<ul>`, and `<ol start="3">`. A list item with one paragraph has no `<p>` in the `<li>`.
- `escapes_text`: the text `<script>` gives `&lt;script&gt;`.
- `empty_paragraph_keeps_its_line`: an empty paragraph between two others gives `<p><br/></p>`.
- `is_empty_rich_text`: true for no nodes, for empty paragraphs, for spaces only, and for an empty list item. False for one letter.

`textBlock.test.tsx`:

- `fills_missing_fields`: `{}` parses to `textBlock.defaults`, which is `{ heading: "", body: { type: "doc", content: [] } }`.
- `renders_heading_and_body`: a `<section>` with an `<h2>` and the body.
- `omits_empty_parts`: an empty or blank heading gives no `<h2>`. An empty body gives no body element. An empty block gives `""`.

`registry.test.ts`: `parseBlock` gives the content with defaults for a `text` block. It gives `null` for the type `photo`, for the type `constructor`, and for `heading: 5`.

`document.test.ts`:

- `parses_the_default_document`: the JSON of `default_document()` in slice 1.
- `keeps_unknown_fields`: an extra field on the document, a page and a block stays in the output, and `theme` stays too.
- `rejects_a_bad_shape`: `null`, `schemaVersion: 2`, no `pages`, a page without `blocks`, and a block without `id` each give `null`.
- `home_page_is_the_page_with_the_empty_slug`: it does not give the gate page, and it does not depend on the order. No home page gives `undefined`.

- [ ] **Step 2: Run the tests to make sure they fail**

Run: `yarn install`, then `yarn workspace @dearest/blocks test`
Expected: FAIL, because the modules do not exist.

- [ ] **Step 3: Implement**

- Use `v.looseObject` in `document.ts`, so that unknown fields stay. Use `v.object` in the content schemas.
- `isSafeHref` tests `/^(https?:\/\/|mailto:|tel:)/i` on the raw text. Do not trim first.
- `registry.ts` keeps the definitions in a `Map`, so `constructor` is not a type.
- `textBlock.module.css` uses `var(--site-color-accent)` for links and `var(--site-font-heading)` for the heading. Set `overflow-wrap: anywhere` on the section, so a long word fits a phone.

- [ ] **Step 4: Run the tests to make sure they pass**

Run: `yarn workspace @dearest/blocks test`, `yarn typecheck`, `yarn fmt:check`
Expected: no error.

- [ ] **Step 5: Commit**

```bash
git add packages yarn.lock
git commit -m "feat(blocks): add the site document and the Text block"
```

---

### Task 3: `<SitePage>` and the guest render (web)

**Files:**

- Create: `packages/blocks/src/SitePage.tsx`, `packages/blocks/src/SitePage.module.css`, `packages/blocks/src/SitePage.test.tsx`, `apps/sites/src/assets.test.ts`
- Modify: `packages/blocks/src/index.ts`, `apps/sites/package.json`, `apps/sites/tsconfig.json`, `apps/sites/vite.config.ts`, `apps/sites/src/{app.tsx,assets.ts,pages.tsx,server.ts,siteSource.ts,styles.css}`, `apps/sites/src/{app,siteSource}.test.ts`

**Interfaces:**

- Consumes: `parseDocument`, `parseBlock`, `renderBlock`, `homePage`, `SiteDocument`, `SitePageData` from Task 2.
- Produces:
  - `SitePage(props: { name: string; document: SiteDocument; page: SitePageData | undefined }): ReactNode` in `@dearest/blocks`. It renders one root `<div>` with the `--site-*` properties, and in it a `<main>` with the `h1` and the blocks. It has no `<html>` or `<head>`, so the preview of slice 3 can use it. `document` has no use yet, but the theme (slice 5) and the navigation (slice 4) need it. If the linter rejects the unused prop, leave `document` out of the destructuring.
  - `PublishedSite.document` in `siteSource.ts` changes to `SiteDocument | null`.
  - In `apps/sites/src/pages.tsx`, `HomePage(props: { site: PublishedSite; cssHref: string })` replaces `SitePage`.

- [ ] **Step 1: Write the failing tests**

`SitePage.test.tsx`: the `h1` has the name. Two Text blocks show in the document order. A block that does not parse is not in the HTML, and the next block is. `page: undefined` gives only the name.

`siteSource.test.ts`:

- `parses_the_document`: a valid document is in the result.
- `bad_document_gives_null`: `document: { "pages": 1 }` gives `found` with `document: null`, and logs `sites: the document of alex-and-sam is not valid`.
- `logs_a_bad_block_without_its_content`: a block `{ id: "b1", type: "photo", content: "secret-text" }` logs `sites: skipped the block b1 (photo) of alex-and-sam`. No log line has `secret-text`. Two reads in 30 seconds give one log line.

`app.test.ts`: change `site.document` to a valid document with one Text block. Add:

- `shows_the_blocks_of_the_home_page`: the HTML has the `h2` and the body, and has no `<script`.
- `does_not_show_the_gate_page`: the text of a block on the gate page is not in the HTML of an open site.
- `bad_document_shows_the_names`: `document: null` gives `200` with the `h1`.

`assets.test.ts`: write a manifest, `server.mjs` and one CSS file to a temporary folder. `loadAssets` gives the `cssHref` of the CSS file. `files` has the CSS file, and it does not have `server.mjs`. A manifest entry with no `css` gives an error.

- [ ] **Step 2: Run the tests to make sure they fail**

Run: `yarn workspace @dearest/blocks test`, `yarn workspace @dearest/sites test`
Expected: FAIL.

- [ ] **Step 3: Implement the page and the source**

- Add `"@dearest/blocks": "workspace:*"` to `apps/sites`. Set `"types": ["node", "vite-plus/client"]` in its `tsconfig.json`.
- Set default values on the root in `SitePage.module.css`: `--site-color-text: #2b2622`, `--site-color-background: #ffffff`, `--site-color-accent: #9c3d54`, `--site-font-heading: Georgia, serif`, `--site-font-body: system-ui, sans-serif`.
- With no blocks, the names are in the centre of the screen, as in slice 1. With blocks, the content is one column with a maximum width of 40rem. Block text aligns left.
- Move the centre layout in `styles.css` from `body` to a class that only `MessagePage` uses. Keep `body { margin: 0 }`.

- [ ] **Step 4: Change the build to one server build**

- `package.json`: `"build": "tsc && vp build"`.
- `src/server.ts`: import `./styles.css`. Call `loadAssets` with the folder of the server file (`new URL(".", import.meta.url)`).
- `src/assets.ts`: the manifest key is `src/server.ts`, and `cssHref` is its first `css` file. Serve only the files in `css` and `assets`. **Warning:** do not serve `entry.file`. It is the server code.
- `vite.config.ts`:

```ts
// One build makes the server file and the CSS of the pages and the blocks.
// A separate CSS build drops the CSS modules of `@dearest/blocks`.
export default defineConfig({
  base: "/to/_assets/",
  publicDir: false,
  build: {
    ssr: "src/server.ts",
    ssrEmitAssets: true,
    outDir: "dist/server",
    assetsDir: "",
    // Not the default `.vite/` folder: the CI artifact upload drops hidden files.
    manifest: "manifest.json",
    rollupOptions: { output: { entryFileNames: "server.mjs" } },
  },
  ssr: { noExternal: true },
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
});
```

The path of the server file stays `dist/server/server.mjs`, so the `Dockerfile`, the `dev` script and CI do not change. If `define` changes the test run, set it only for the `build` command.

- [ ] **Step 5: Run the tests and check the build**

Run: `yarn test`, `yarn typecheck`, `yarn build`
Expected: no error.

Run: `ls apps/sites/dist/server`
Expected: `manifest.json`, `server.mjs` and one CSS file.

Start the server with `yarn workspace @dearest/sites dev`, with a local API that has a site. Then:

- `curl -s localhost:3100/to/<slug>`: each class name in the HTML is in the CSS file of the `<link>`.
- `curl -si localhost:3100/to/_assets/server.mjs`: `404`.

- [ ] **Step 6: Commit**

```bash
git add packages apps/sites yarn.lock
git commit -m "feat(sites): show the blocks of the home page"
```

---

### Task 4: The builder: API calls and draft edits (web)

**Files:**

- Create: `apps/app/src/site/draft.ts`, `apps/app/src/site/draft.test.ts`
- Modify: `apps/app/package.json` (add `@dearest/blocks`), `apps/app/src/api/{sites.ts,sites.test.ts,errors.ts,errors.test.ts,index.ts}`

**Interfaces:**

- Consumes: the endpoints of Task 1, `SiteDocument`, `SiteBlock`, `homePage`, `textBlock` from Task 2.
- Produces:

```ts
// api/sites.ts
export function saveSiteDraft(
  tenantId: string,
  input: { draft: SiteDocument; updated_at: string },
): Promise<SiteVersions>;
export function publishSite(tenantId: string, input: { updated_at: string }): Promise<SiteVersions>;

// site/draft.ts: each function returns a new document and does not change its input
export function addTextBlock(document: SiteDocument, id: string): SiteDocument; // at the end
export function updateBlockContent(
  document: SiteDocument,
  id: string,
  changes: Record<string, unknown>,
): SiteDocument;
export function removeBlock(document: SiteDocument, id: string): SiteDocument;
export function moveBlock(document: SiteDocument, id: string, overId: string): SiteDocument;
export function hasUnpublishedChanges(versions: {
  updated_at: string;
  published_at: string | null;
}): boolean;
```

- [ ] **Step 1: Write the failing tests**

`sites.test.ts`: `save_draft_sends_the_version` (`PUT .../site/draft`, exact body) and `publish_sends_the_version` (`POST .../site/publish`, exact body).

`errors.test.ts`: the message for each new code:

- `draft_conflict`: "Someone else changed the website. Load the latest version."
- `document_too_large`: "The website is too large. Remove some text and try again."

`draft.test.ts`, with a document that has a gate page, a home page, a second page and unknown fields:

- `edits_change_only_the_home_page`: after each edit function, the other pages, `theme` and the unknown fields are equal to the input. The input object does not change.
- `add_text_block`: the last block is `{ id, type: "text", content: textBlock.defaults }`.
- `update_keeps_unknown_content_fields`: `{ heading: "a", align: "center" }` with the change `{ heading: "b" }` gives `{ heading: "b", align: "center" }`.
- `remove_block` and `move_block`: move the first to the last position, the last to the first, and a block onto itself.
- `unknown_id_gives_the_same_document`: for update, remove and move, the result is the same object.
- `has_unpublished_changes`: true for `published_at: null` and for a later `updated_at`. False for equal dates and for an earlier `updated_at`.

- [ ] **Step 2: Run the tests to make sure they fail**

Run: `yarn workspace @dearest/app test`
Expected: FAIL.

- [ ] **Step 3: Implement**

Make the client from the local API first (see "Global Constraints"). Add the two codes to `ERROR_CODES`. Export the type `SiteVersions` from `api/index.ts`. These two calls are functions, not hooks, because the saver of Task 5 calls them.

- [ ] **Step 4: Run the tests to make sure they pass**

Run: `yarn workspace @dearest/app test`, `yarn typecheck`
Expected: no error.

- [ ] **Step 5: Commit**

```bash
git add apps/app yarn.lock
git commit -m "feat(app): add the draft calls and the block edits"
```

---

### Task 5: The builder: autosave (web)

**Files:**

- Create: `apps/app/src/site/draftSaver.ts`, `apps/app/src/site/draftSaver.test.ts`

**Interfaces:**

- Consumes: `errorCode` from `api/errors.ts`. The types `SiteDocument` and `SiteVersions`.
- Produces:

```ts
export const SAVE_DELAY_MS = 1_000;
export type SaveState =
  | { kind: "saved" }
  | { kind: "unsaved" } // the timer runs
  | { kind: "saving" }
  | { kind: "error"; error: unknown }
  | { kind: "conflict" };
export type DraftSaver = {
  change(draft: SiteDocument): void;
  /** Save now. Gives true if the server has the last draft. */
  flush(): Promise<boolean>;
  /** Save, then publish. Throws the error of the publish call. Gives false if the save failed. */
  publish(): Promise<boolean>;
  state(): SaveState;
};
export function createDraftSaver(options: {
  versions: SiteVersions;
  save: (input: { draft: SiteDocument; updated_at: string }) => Promise<SiteVersions>;
  publish: (input: { updated_at: string }) => Promise<SiteVersions>;
  onState: (state: SaveState) => void;
  /** Called after each good save (with the draft) and each good publish (with null). */
  onVersions: (versions: SiteVersions, draft: SiteDocument | null) => void;
}): DraftSaver;
```

- [ ] **Step 1: Write the failing tests**

Use `vi.useFakeTimers()` and promises that the test resolves.

| Test                                    | Assert                                                                                                                                                              |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `saves_once_after_the_last_change`      | Three changes in 1 second give one `save` with the third draft, 1000 ms after the third change                                                                      |
| `uses_the_version_of_the_last_save`     | The second save sends the `updated_at` of the first response                                                                                                        |
| `one_save_runs_at_a_time`               | A change during a save does not start a second save. After the first save ends, the new draft saves with the new version. The state does not become `saved` between |
| `flush_saves_now`                       | `flush` during the timer saves at once and gives `true`. With nothing to save, it gives `true` and does not call `save`                                             |
| `flush_waits_for_the_last_draft`        | `flush` during a save, with a newer change, resolves only after the second save                                                                                     |
| `error_keeps_the_draft`                 | A failed save gives the state `error`, and `flush` gives `false`. The next `flush` sends the same draft again. A new `change` also starts the timer again           |
| `conflict_stops_all_saves`              | After `409 draft_conflict`, the state is `conflict`. More changes, a `flush` and a `publish` call nothing. `flush` and `publish` give `false`                       |
| `publish_saves_first`                   | `publish` with an unsaved change calls `save`, then `publish` with the new `updated_at`                                                                             |
| `publish_does_not_run_after_a_bad_save` | It gives `false`, and `publish` is not called                                                                                                                       |
| `publish_conflict`                      | `409 draft_conflict` from `publish` sets the state `conflict` and gives `false`. A different error is thrown, and the state stays `saved`                           |
| `change_during_publish_saves_later`     | A change during the publish call saves after it ends. The draft is not lost                                                                                         |

- [ ] **Step 2: Run the tests to make sure they fail**

Run: `yarn workspace @dearest/app test`
Expected: FAIL, because the module does not exist.

- [ ] **Step 3: Implement `createDraftSaver`**

It has no React and no fetch. Run saves and publishes in one queue, so that only one request is active. A save takes the newest draft when it starts, not when it enters the queue.

- [ ] **Step 4: Run the tests to make sure they pass**

Run: `yarn workspace @dearest/app test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/app/src/site
git commit -m "feat(app): add the draft autosave"
```

---

### Task 6: The builder: the block editor (web)

**Files:**

- Create, in `apps/app/src/site/`: `linkHref.ts`, `linkHref.test.ts`, `useDraftEditor.ts`, `SiteEditor.tsx`, `BlockCard.tsx`, `TextBlockForm.tsx`, `RichTextInput.tsx`
- Modify: `apps/app/package.json`, `apps/app/src/App.tsx` (import `@mantine/tiptap/styles.css` after the core styles), `apps/app/src/api/sites.ts`, `apps/app/src/pages/WebsitePage.tsx`, `README.md`

**Interfaces:**

- Consumes: Task 4 (`draft.ts`, `saveSiteDraft`, `publishSite`), Task 5 (`createDraftSaver`, `SaveState`), `parseDocument`, `parseBlock`, `homePage`, `isSafeHref`, `isEmptyRichText`, `RichTextDoc` from `@dearest/blocks`.
- Produces:
  - `normalizeHref(input: string): string | null`
  - `RichTextInput(props: { label: string; initialValue: RichTextDoc; onChange: (value: RichTextDoc) => void })`
  - `useDraftEditor(tenantId: string, site: Site, document: SiteDocument)`: gives `document`, `edit(change: (document: SiteDocument) => SiteDocument)`, `versions`, `saveState`, `retry()`, `publish` (a mutation) and `reload()`
  - `SiteEditor(props: { tenantId: string; site: Site })`

- [ ] **Step 1: Write the failing tests for `normalizeHref`**

- `https://a.com/x` stays. `" www.hotel.com "` and `hotel.com/rooms?a=1` get `https://`. `sam@example.com` gets `mailto:`. `mailto:a@b.com` and `tel:+44123` stay.
- `javascript:alert(1)`, `data:text/html,x`, `our hotel`, `hotel` and `""` give `null`.
- Each result that is not `null` passes `isSafeHref`.

Run: `yarn workspace @dearest/app test`. Expected: FAIL. Implement it, and run the tests again. Expected: PASS.

- [ ] **Step 2: Make `RichTextInput`**

Add the Mantine, Tiptap and dnd-kit packages of "Tech Stack". Tiptap needs `@tiptap/core`, `@tiptap/pm`, `@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/extension-link` and `@tiptap/extension-list`, all at 3.35.3.

- Use `useEditor` and `RichTextEditor` from `@mantine/tiptap`. The toolbar has Bold, Italic, Link, Unlink, Bullet list and Ordered list. Give the text area an accessible name from `label`.
- `StarterKit`: set `heading`, `blockquote`, `code`, `codeBlock`, `horizontalRule`, `strike`, `underline`, `link`, `listItem` and `trailingNode` to `false`. Add `ListItem.extend({ content: "paragraph" })`.
- `trailingNode: false` is important. Without it, the editor changes the document when it opens, and the builder saves a draft that nobody edited.
- `Link`: `openOnClick: false`, `defaultProtocol: "https"`, `isAllowedUri: (url) => isSafeHref(url)`. Extend its `setLink` command: call `normalizeHref` first, and return `false` for `null`.
- Hide the "external link" switch of the Mantine link control (`linkEditorExternalControl`), because the format has no target.
- Read the initial value one time. The editor owns the text after that. `onUpdate` calls `onChange` with `editor.getJSON()`.

- [ ] **Step 3: Make `useDraftEditor`**

- Make the saver one time for each mount, in a `useState` initializer. `save` and `publish` call the API functions of Task 4.
- `edit` changes the document in the state and calls `saver.change`. If the change returns the same object, do nothing. Two edits in one event must both apply, so keep the newest document in a ref.
- `onVersions` updates `versions` and the query cache: `siteKeys.detail(tenantId)` gets the new dates, and the new draft after a save.
- `useBlocker`: `shouldBlockFn` calls `saver.flush()`. If the result is `false`, ask with `window.confirm("Your last changes are not saved. Leave the page?")`, and block if the user cancels. `enableBeforeUnload` is true while the state is not `saved`.
- `reload` fetches the site again, puts it in the cache, and makes a new editor. The parent does this with a new `key`.

- [ ] **Step 4: Make the editor and put it on the page**

`SiteEditor`:

- `parseDocument(site.draft)` gives `null`: show an error alert "This website cannot be edited here", and no editor.
- Title "Home page", then the blocks, then the button "Add text". A new block gets `crypto.randomUUID()` as its ID, and its heading field gets the focus.
- With no blocks, show "Your home page shows only your names. Add text to tell guests more."
- Status text with `role="status"`: "Saved", "Saving…" (for `unsaved` and `saving`), "Not saved". For `error`, show an alert with `errorMessage(error)` and the button "Try again" (`retry`).
- For `conflict`, show an alert "Someone else changed the website" with the text "Load the latest version to continue. You lose your changes that are not saved." and the button "Load the latest version" (`reload`). Disable the fields and "Publish".
- Button "Publish": enabled if `hasUnpublishedChanges(versions)` is true or the state is not `saved`. After a good publish, show "Published. Guests can see the changes in 30 seconds or less." until the next edit. Show an error of the publish in an alert.
- If there are changes to publish, show "Guests do not see your latest changes yet."

`BlockCard`: a drag handle, the form, and a remove button.

- Use `DndContext` and `SortableContext` with the pointer sensor and the keyboard sensor. Only the handle starts a drag, so text selection works. Set `touch-action: none` on the handle.
- Labels: "Move text block <n>" and "Remove text block <n>".
- A block with content asks `window.confirm("Remove this text block?")` first. An empty block does not ask.
- If `parseBlock` gives `null`, show "This block cannot be edited here. Guests do not see it." The user can move it and remove it.

`TextBlockForm`: a `TextInput` "Heading (optional)" and a `RichTextInput` "Text". Each change calls `updateBlockContent` with only the changed field.

`WebsitePage` and `useSite`:

- `useSite(tenantId, options?: { refetchOnMount?: "always" })`. `WebsitePage` uses `"always"` and shows the loader until `isFetchedAfterMount` is true. So the editor does not start with an old draft from the cache.
- **Change the order of the checks:** show the "Could not load the website" alert only if `site.data` is `undefined` or the tenant has no data. The code of slice 1 shows it for each error. A failed background refresh would then remove the editor and the text in it.
- Show `SiteEditor` below the address form if `site` is not `null`. A change of the address must not make a new editor.
- Keep the text "Changes can take up to 30 seconds to show." at the address.

- [ ] **Step 5: Run all checks**

Run: `yarn test`, `yarn typecheck`, `yarn build`, `yarn fmt:check`
Expected: no error.

Run: `grep -lE "mantine|prosemirror" -r apps/sites/dist`
Expected: no output.

- [ ] **Step 6: Check in a browser**

Start the API with Docker Compose, `yarn dev` and `yarn workspace @dearest/sites dev`. Do these checks:

1. Open the Website page and wait 5 seconds. The network panel shows no draft save.
2. Add two blocks with bold text, a list and the link `www.hotel.com`. The status becomes "Saved". The guest page does not change.
3. Reorder the blocks with the mouse, and with the keyboard (Tab to the handle, Space, arrow, Space). Publish. In 30 seconds, the guest page shows the blocks in that order, and the link opens `https://www.hotel.com`.
4. Type a letter and click "Members" at once. Go back. The letter is there.
5. Open the page in two browsers as two members. Edit in the first, then in the second. The second shows the conflict alert. "Load the latest version" shows the text of the first.
6. Set the network to offline and type. "Not saved" and "Try again" show, and the text stays. Go online and press "Try again". The status becomes "Saved".
7. Paste text from a web page with headings, an image and a table. Only the text, bold, italic, links and lists stay, and the block saves.
8. Do checks 2 and 3 at a width of 375 px.

- [ ] **Step 7: Update the README and commit**

In "Repository layout", describe `packages/blocks/` and remove the text about the empty folder. In "Pages", change the purpose of `/w/$tenantId/website`. In "App layout", add `apps/app/src/site/`.

```bash
git add apps/app README.md yarn.lock
git commit -m "feat(app): edit and publish the blocks of the home page"
```

---

## Rollout

The owner does these steps, because they change production.

1. Merge the API pull request and wait for the deploy. The old builder continues to work, because the change only adds a field and two routes.
2. Run the web CI again, so that it makes the client from the deployed spec. Then merge the web pull request. It deploys the two images, because `packages/` changed.
3. Do these checks:
   - In `app.dearest.rsvp`, add a Text block and publish. `https://dearest.rsvp/to/<slug>` shows it on a phone in 30 seconds or less.
   - A site that has no blocks shows the names as before.
   - `curl -i https://dearest.rsvp/to/_assets/server.mjs` gives `404`.
   - A Lighthouse mobile run shows an LCP of 2.0 s or less, a CLS of 0.05 or less, and 0 KB of JavaScript.

### Roll back

This slice has no migration, so each image can go back to the slice 1 image. Do not use the slice 1 rollback steps with `migration down`: they delete all sites.

Roll back the web images before the API, because the new builder needs the new routes. The old `sites` image shows only the names. The drafts and the published documents stay in the database.
