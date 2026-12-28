# Live Preview (Guest Sites Slice 3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The builder shows the draft in an iframe beside the editor, with phone, tablet and desktop widths.

**Architecture:** `apps/app` gets a second HTML page, `/preview.html`, that renders `<SitePage>`. The editor shows that page in an iframe and sends the name and the draft with `postMessage`. The live site and the preview import the same CSS from `@dearest/blocks`.

**Tech Stack:** Node 24, yarn 4, Vite+ 1.0.0 (Rolldown), TypeScript 7.0.2, React 19.3.1, Mantine 9.9.0. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-28-live-preview-design.md`. The parent spec is `docs/superpowers/specs/2026-11-26-guest-sites-design.md`.

## Global Constraints

- Widths: phone 390 px, tablet 768 px, desktop 1280 px. Phone is the default.
- The side-by-side layout starts at `75em` (the Mantine breakpoint `lg`). Below that, an "Edit / Preview" switch shows one part at a time.
- The preview page does not import Mantine, the router, the API layer or Tiptap. It does not load Google Fonts.
- `packages/blocks` does not import Mantine or Tiptap.
- A guest page ships 0 KB of JavaScript.
- `nginx` sends `X-Frame-Options: SAMEORIGIN` only for `/preview.html`. All other paths keep `DENY`.
- The preview accepts a message only if `event.origin` is its own origin and `event.source` is `window.parent`.
- No API change. No new dependencies. No page list, theme or gate page.
- Write comments, documents, UI text and commit messages in Simplified Technical English: short sentences, active voice, simple tenses.
- Run `yarn fmt` before each commit. `yarn typecheck`, `yarn test` and `yarn build` must pass at the root.

## Review Focus

- A message that is not from the builder, or that has a bad shape (for example from a browser extension): the preview ignores it and does not fail. Task 1 tests it.
- A draft that is not a valid site document: the preview keeps the last page. Task 1 tests it.
- A panel with width 0, for example a hidden panel: the scale is never 0, negative or infinite. Task 2 tests it.
- A panel wider than the device: the preview does not scale up. Task 2 tests it.
- An edit before the iframe loads: the `load` event sends the newest draft. Task 2 checks it in the code review, because the repository has no DOM tests.

## Facts from a trial build (2026-12-28)

- `build.rollupOptions.input: ["index.html", "preview.html"]` works. The build puts the block CSS in a shared file. The preview page does not load the Mantine CSS.
- `apps/sites` still makes one CSS file when `server.ts` imports `@dearest/blocks/base.css` before `./styles.css`.
- Module scripts run before the `load` event of the iframe. Thus the builder can send the draft on `load`, and the page does not need to send a "ready" message.

---

### Task 1: The preview page

**Files:**

- Create: `packages/blocks/src/base.css`, `apps/app/preview.html`, `apps/app/src/preview/main.tsx`, `apps/app/src/preview/message.ts`
- Modify: `packages/blocks/package.json`, `apps/sites/src/server.ts`, `apps/sites/src/styles.css`, `apps/app/vite.config.ts`, `apps/app/nginx.conf`
- Test: `apps/app/src/preview/message.test.ts`

**Interfaces:**

- Consumes: `SitePage`, `homePage`, `parseDocument`, `SiteDocument` from `@dearest/blocks`.
- Produces, from `apps/app/src/preview/message.ts`:
  - `type PreviewContent = { name: string; document: SiteDocument }`
  - `previewMessage(content: PreviewContent): { type: "dearest:preview" } & PreviewContent`
  - `readPreviewMessage(data: unknown): PreviewContent | null`
- Produces: the page `/preview.html`.

- [ ] **Step 1: Write the failing test** in `message.test.ts` (import from `vite-plus/test`, as the other tests do)

```ts
const document: SiteDocument = { schemaVersion: 1, pages: [] };

it("reads the message that the builder sends", () => {
  const content = { name: "Alex & Sam", document };
  // `postMessage` makes a structured clone of the message.
  expect(readPreviewMessage(structuredClone(previewMessage(content)))).toEqual(content);
});

it.each([
  null,
  undefined,
  "text",
  7,
  {},
  { type: "other", name: "Alex & Sam", document },
  { type: "dearest:preview", document },
  { type: "dearest:preview", name: 7, document },
  { type: "dearest:preview", name: "Alex & Sam" },
  { type: "dearest:preview", name: "Alex & Sam", document: { schemaVersion: 2, pages: [] } },
])("ignores a message that is not valid: %j", (data) => {
  expect(readPreviewMessage(data)).toBeNull();
});
```

- [ ] **Step 2: Run it.** `yarn workspace @dearest/app test src/preview/message.test.ts`. Expected: FAIL, the module does not exist.
- [ ] **Step 3: Implement `message.ts`.** Use `parseDocument` for the document. Do not add Valibot to `apps/app`.
- [ ] **Step 4: Run the test again.** Expected: PASS.
- [ ] **Step 5: Move the shared CSS.** `packages/blocks/src/base.css` gets the `body { margin: 0; }` rule, and `apps/sites/src/styles.css` loses it. Add `"./base.css": "./src/base.css"` to the `exports` of `packages/blocks`. In `apps/sites/src/server.ts`, import `@dearest/blocks/base.css` before `./styles.css`.
- [ ] **Step 6: Make `preview.html`.** It has the doctype, `<html lang="en">`, the charset, `<meta name="viewport" content="width=device-width, initial-scale=1" />` (the same as the guest page), `<base target="_blank" />`, the title "Website preview", `<div id="root">`, and the module script `/src/preview/main.tsx`. A comment tells why the `base` element is there: a link must not replace the preview.
- [ ] **Step 7: Make `main.tsx`.** Import `@dearest/blocks/base.css`. Make one React root. On each `message` event, check the origin and the source (see "Global Constraints"), read the message, and render `<SitePage name document page={homePage(document)} />` into the same root. Ignore a `null` result. Before the first message, the page is empty.
- [ ] **Step 8: Add the page to the build.** In `apps/app/vite.config.ts`, set `build.rollupOptions.input` to `["index.html", "preview.html"]`.
- [ ] **Step 9: Change `nginx.conf`.** Add `location = /preview.html`. It repeats the four security headers, but `X-Frame-Options` is `"SAMEORIGIN"`. It also sends `Cache-Control "no-cache"`, so an old page does not ask for files of an old build. A comment tells that only the builder can frame this page.
- [ ] **Step 10: Check the build and the headers.**

```bash
yarn typecheck && yarn test && yarn build
grep -o 'assets/[^"]*css' apps/app/dist/preview.html | while read -r f; do grep -c mantine "apps/app/dist/$f"; done
docker build -q -t dearest-web-preview-check apps/app
docker run -d --rm --name dearest-web-preview-check -p 18080:8080 dearest-web-preview-check
for p in /preview.html / /w/x/website; do echo "$p"; curl -sI "http://localhost:18080$p" | grep -iE 'HTTP/|x-frame|cache-control'; done
docker stop dearest-web-preview-check && docker rmi dearest-web-preview-check
```

Expected: each CSS count is `0`. `/preview.html` gives `200`, `SAMEORIGIN` and `no-cache`. The other two paths give `200` and `DENY`. `apps/sites/dist/server` has one CSS file, and it contains `body{margin:0}`.

- [ ] **Step 11: Commit.** `feat(app): add the page that shows the draft of a site`

### Task 2: The preview beside the editor

**Files:**

- Create: `apps/app/src/site/SitePreview.tsx`, `apps/app/src/site/SitePreview.module.css`, `apps/app/src/site/previewSize.ts`
- Modify: `apps/app/src/site/SiteEditor.tsx`, `apps/app/src/site/SiteEditor.module.css`, `apps/app/src/pages/WebsitePage.tsx`, `README.md`
- Test: `apps/app/src/site/previewSize.test.ts`

**Interfaces:**

- Consumes: `previewMessage(content: PreviewContent)` from `../preview/message`, and the page `/preview.html`.
- Produces:
  - `PREVIEW_WIDTHS = { phone: 390, tablet: 768, desktop: 1280 }`, `type PreviewDevice = keyof typeof PREVIEW_WIDTHS`, and `previewScale(available: number, width: number): number` in `previewSize.ts`
  - `SitePreview(props: { name: string; document: SiteDocument })` in `SitePreview.tsx`
  - `SiteEditor` gets a new prop `weddingName: string`

- [ ] **Step 1: Write the failing test** in `previewSize.test.ts`

```ts
it.each([
  [640, 1280, 0.5],
  [390, 390, 1],
  // The preview does not scale up.
  [900, 390, 1],
  // A hidden panel has no width.
  [0, 390, 1],
])("scales a space of %d px for a page of %d px to %d", (available, width, scale) => {
  expect(previewScale(available, width)).toBe(scale);
});
```

- [ ] **Step 2: Run it.** `yarn workspace @dearest/app test src/site/previewSize.test.ts`. Expected: FAIL, the module does not exist.
- [ ] **Step 3: Implement `previewSize.ts`.**
- [ ] **Step 4: Run the test again.** Expected: PASS.
- [ ] **Step 5: Make `SitePreview`.**
  - A Mantine `SegmentedControl` with `aria-label="Preview width"` and the labels "Phone", "Tablet" and "Desktop" selects the device.
  - Below it, a frame area fills the remaining height of the panel. Measure it with `useElementSize` from `@mantine/hooks`. The frame area clips its overflow.
  - The iframe has `src="/preview.html"` and `title="Website preview"`. Its width is the device width. Its height is the measured height divided by the scale. It has `transform: scale(scale)` with the origin at the top left. The scaled iframe is in the horizontal centre of the frame area. It has a thin border in `--mantine-color-stone-2`.
  - Send `previewMessage({ name, document })` to `contentWindow` with the target origin `window.location.origin`. Send it in the `onLoad` handler and in an effect after each change of `name` or `document`. The `onLoad` handler must send the newest values. A device change must not load the iframe again.
- [ ] **Step 6: Change the layout of `SiteEditor`.** Pass `weddingName` through to `HomePageEditor`. Keep the behaviour of the blocks, the alerts, the save and the publish. Use this structure:

```
Stack
  SegmentedControl  "Edit" | "Preview"   (hiddenFrom="lg", aria-label="Editor view")
  div.layout [data-view="edit" | "preview"]
    div.editor
      div.blocks    the title "Home page" and the block list
      Stack.bar     the alerts, Publish and the status (the current bar)
    div.preview     <SitePreview name={weddingName} document={document} />
```

The CSS, which has decisions that are not obvious:

- At `75em` or more, `.layout` is a grid: `minmax(0, 1fr) minmax(0, 1.2fr)`, with a gap of `--mantine-spacing-xl`. `.preview` is sticky with `align-self: start`. Its top is `calc(var(--app-shell-header-height) + var(--mantine-spacing-md))`, and its height is the height of the screen (`100dvh`) minus the header and minus two times `--mantine-spacing-md`.
- Below `75em`, `.layout` is a flex column and `.editor` has `display: contents`. Thus `.bar` is a flex item of `.layout` and stays sticky at the bottom in the two views. `.bar` has `order: 1`, so it comes after the preview. `data-view` hides `.blocks` or `.preview` with `display: none`. Do not unmount a panel, because an open text editor must keep its state. `.preview` has a height of `70dvh`.
- A grid item is sticky only in its own cell. Do not put `.bar` in a grid row of its own.
- [ ] **Step 7: Change `WebsitePage`.** The page has a maximum width of 1400 px. The title and the address form keep a maximum width of 600 px. Pass `tenant.data.name` as `weddingName`. A wedding without a site shows no preview.
- [ ] **Step 8: Update `README.md`.** The row of `/w/$tenantId/website` also names the preview. "App layout" gets a line for `apps/app/src/preview/`: the page in the preview iframe, that it has no Mantine, and that `nginx.conf` lets only the builder frame it.
- [ ] **Step 9: Check.** `yarn fmt && yarn typecheck && yarn test && yarn build`. Expected: all pass.
- [ ] **Step 10: Commit.** `feat(app): show a live preview beside the editor`

## Final check in the browser

The controller does these checks with a local API, after the two tasks.

1. At 1440 px, the preview is beside the editor. A change of text, a new block, a move and a removal show at once.
2. Each of the three widths shows the full page width. The window of the iframe has 390, 768 and 1280 px.
3. At 375 px, the switch shows one part at a time. "Publish" stays in view in the two views.
4. A link in the preview opens a new tab.
5. After a publish, the live page and the preview have the same HTML in `<body>` and the same computed styles.
