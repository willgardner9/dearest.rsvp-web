# Website Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the Website page three tabs and a collapsible sidebar, with one site theme.

**Architecture:** `packages/blocks` keeps only the Classic theme with two colours. `WebsitePage` owns one Mantine `Tabs`; the editor stays mounted on each tab. `WeddingLayout` owns the sidebar state.

**Tech Stack:** React 19, Mantine 9.9, TanStack Router and Query, Hono (`apps/sites`), `vite-plus/test`.

**Spec:** `docs/superpowers/specs/2026-12-29-website-page-design.md`

## Global Constraints

- No API change. No full screen mode. No change to the fonts of the app.
- Classic: background `#ffffff`, accent `#9c3d54`, heading `Georgia, serif`, body `system-ui, sans-serif`.
- The app ignores `theme.preset` and `theme.fonts`. An edit keeps unknown document fields.
- A guest page preloads no font file and asks no third party for a font.
- No text in `apps/` contains "30 seconds".
- Run `yarn fmt` before each commit. A pre-commit hook checks the format.
- Each commit message ends with `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`.
- Write comments in Simplified Technical English, as the code around them does.

## Review Focus

1. A stored site with `preset: "evening"` and one own colour: it keeps that colour and takes Classic for the other. (Task 1 test.)
2. A wrong document that the editor cannot read: the "Settings" tab still works. (Task 2 check.)
3. A change of tab during a save: the text and the save state stay. (Task 2 check.)
4. A slug that differs only by case or spaces: no warning. (Task 3 test.)
5. A collapsed desktop sidebar: the small screen menu still opens. (Task 4 check.)

---

### Task 1: One theme

**Files:**

- Modify: `packages/blocks/src/theme.ts`, `index.ts`, `package.json`; tests `theme.test.ts`, `SitePage.test.tsx`, `GatePage.test.tsx`
- Delete: `packages/blocks/src/fonts.css`, `fontFiles.ts`, `apps/sites/src/fonts.test.ts`
- Modify: `apps/sites/src/pages.tsx`, `server.ts`; tests `app.test.ts`, `gate.test.ts`
- Modify: `apps/app/src/preview/main.tsx`, `site/theme.ts`, `site/theme.test.ts`, `site/ThemeSettings.tsx`, `site/SiteEditor.tsx`
- Delete: `apps/app/src/site/ThemeSettings.module.css`
- Modify: `yarn.lock` (with `yarn install`)

**Interfaces:**

- Produces in `@dearest/blocks`: `type SiteTheme = { accent: string; background: string }`, `CLASSIC_THEME: SiteTheme`, `readTheme(document): SiteTheme`, `themeStyle(theme: SiteTheme): CSSProperties`, `contrast`, `textColor`, `isColor`.
- Removes: `THEME_PRESETS`, `FONT_PAIRS`, `PresetId`, `FontPairId`, `ThemeValues`, exports `./fonts.css` and `./fontFiles`.
- Produces in `apps/app/src/site/theme.ts`: `changeTheme(document, changes: Partial<SiteTheme>)`, `resetColors(document): SiteDocument`, `colorFromText`. Removes `applyPreset`, `isPresetInUse`.

- [ ] **Step 1: Write the failing tests**

`packages/blocks/src/theme.test.ts` (replace the preset and font tests; keep `isColor`, `contrast`, `textColor`):

```ts
const classic = { accent: "#9c3d54", background: "#ffffff" };

it.each([undefined, null, [], "evening", { preset: "evening" }, { fonts: "jost" }])(
  "gives_classic_for %s",
  (theme) => expect(readTheme(withTheme(theme))).toEqual(classic),
);

it("keeps_one_own_colour_of_an_old_preset_site", () => {
  expect(readTheme(withTheme({ preset: "evening", accent: "#ABCDEF" }))).toEqual({
    ...classic,
    accent: "#ABCDEF",
  });
});

it.each(["red", "#fff", "#12345g", "#123456;", "red;background:url(//x)", 5, null])(
  "a_bad_colour_uses_classic: %s",
  (bad) => expect(readTheme(withTheme({ accent: bad, background: bad }))).toEqual(classic),
);

it("classic_accent_is_readable", () => {
  expect(contrast(CLASSIC_THEME.accent, CLASSIC_THEME.background)).toBeGreaterThanOrEqual(4.5);
});
```

`apps/app/src/site/theme.test.ts`: keep the `changeTheme` and `colorFromText` tests without `preset` and `fonts`. Add:

```ts
test("reset_colors_removes_the_own_colours_and_keeps_unknown_fields", () => {
  const own = { ...start, theme: { accent: "#111111", background: "#222222", note: "keep" } };
  expect(resetColors(own)).toEqual({ ...start, theme: { note: "keep" } });
});

test("reset_colors_with_no_effect_gives_the_same_document", () => {
  expect(resetColors(start)).toBe(start);
});
```

In `SitePage.test.tsx`, `GatePage.test.tsx`, `app.test.ts` and `gate.test.ts`, use `theme: { background: "#1e2433", accent: "#e0b872" }` where they use `preset: "evening"`. Replace the preload tests with one that asserts `not.toContain('rel="preload"')` for a site with `theme: { preset: "evening", fonts: "jost" }`, for the guest page and the gate page.

- [ ] **Step 2: Run `yarn test`.** Expected: FAIL (`CLASSIC_THEME`, `resetColors` not defined).

- [ ] **Step 3: Implement.** `themeStyle` still sets all five `--site-*` properties. Remove the `fonts` prop of `Page` in `pages.tsx`. Remove the five `@fontsource-variable/*` dependencies, then run `yarn install`.

`ThemeSettings` props become `{ theme, disabled, onChange, onReset, onDragging }`. It is a plain `Stack`, not an accordion: the two colour fields, the contrast warning, then a `variant="default"` button "Use Classic colours", disabled when the theme equals `CLASSIC_THEME`.

- [ ] **Step 4: Run `yarn test && yarn typecheck`.** Expected: PASS. Run `rg -n "fontsource|FONT_PAIRS|THEME_PRESETS|PRELOAD_FONTS" apps packages yarn.lock`. Expected: no match.

- [ ] **Step 5: Commit** `feat(sites): keep only the Classic theme with two colours`.

### Task 2: Three tabs

**Files:**

- Modify: `apps/app/src/pages/WebsitePage.tsx`, `site/SiteEditor.tsx`, `site/SiteEditor.module.css`

**Interfaces:**

- Produces: `type WebsiteTab = "pages" | "theme" | "settings"`, exported from `SiteEditor.tsx`. `SiteEditor` gets the prop `tab: WebsiteTab`.

- [ ] **Step 1: Add the tabs in `WebsiteSettings`.** A site that exists gets `<Tabs value keepMounted keepMountedMode="display-none">` with the list "Pages", "Theme", "Settings"; the start value is "pages". The "settings" panel has two `<Paper withBorder p="md" maw={600}>` cards: `LinkForm` and `AccessSettings`. A wedding without a site shows only `LinkForm`, with no tabs.

WARNING: Do not use the default `keepMountedMode`. `Activity` stops the effects of the hidden editor.

- [ ] **Step 2: Split the editor column.** In `PagesEditor`, a `Tabs.Panel value="pages"` holds the page tree, title and blocks. A `Tabs.Panel value="theme"` holds `ThemeSettings`. The preview and the bar are outside the panels. When `tab === "settings"`, hide `.layout`, and add `.layout[hidden] { display: none; }` because `display: flex` wins over `hidden`. The "cannot be edited here" alert goes in the "pages" panel.

- [ ] **Step 3: Run `yarn typecheck && yarn test`.** Expected: PASS.

- [ ] **Step 4: Check in the browser.** Type in a text block, change to "Settings" and back at once: the text stays and the status goes to "Saved". The preview shows after the change back. At 375 px width, "Edit" and "Preview" work on "Pages" and "Theme".

- [ ] **Step 5: Commit** `feat(app): give the website page three tabs`.

### Task 3: Warnings and messages

**Files:**

- Modify: `apps/app/src/slug.ts`, `slug.test.ts`, `pages/WebsitePage.tsx`, `pages/WeddingDetailsPage.tsx`, `site/PageSettings.tsx`, `site/AccessSettings.tsx`, `site/SiteEditor.tsx`

**Interfaces:**

- Produces in `slug.ts`: `normalizeSlug(value: string): string` (moved from `WebsitePage.tsx`) and `slugChanged(value: string, saved: string | undefined): boolean`.
- `PageSettings` gets `savedSlug: string | undefined`: the slug of the page in `initialDocument`. `undefined` for a new page.

- [ ] **Step 1: Write the failing test**

```ts
test("slug_changed", () => {
  expect(slugChanged("alex-and-sam", "alex-and-sam")).toBe(false);
  expect(slugChanged("  Alex-And-Sam ", "alex-and-sam")).toBe(false);
  expect(slugChanged("alex", "alex-and-sam")).toBe(true);
  expect(slugChanged("travel", undefined)).toBe(false);
});
```

- [ ] **Step 2: Run `yarn workspace @dearest/app test`.** Expected: FAIL (`slugChanged` not defined).

- [ ] **Step 3: Implement.** Each link field has the description only when `slugChanged` is true. `LinkForm` must render again on each change of the field (controlled form mode, or `form.watch`). Change the messages to "Saved." and "Published." Delete "Changes can take up to 30 seconds to show."

- [ ] **Step 4: Run `yarn test && yarn typecheck`, then `rg -n "30 seconds" apps packages`.** Expected: PASS and no match.

- [ ] **Step 5: Commit** `fix(app): warn about links only after a change`.

### Task 4: Sidebar and site link

**Files:**

- Modify: `apps/app/src/components/WeddingLayout.tsx`, `WeddingLayout.module.css`, `pages/WebsitePage.tsx`

- [ ] **Step 1: Add the sidebar button.** `useLocalStorage({ key: "dearest.sidebar-collapsed", defaultValue: false, getInitialValueInEffect: false })`. `navbar.collapsed` becomes `{ mobile: !opened, desktop: collapsed }`. An `ActionIcon` with `visibleFrom="sm"`, `SidebarSimpleIcon`, `aria-label="Toggle sidebar"` and `aria-expanded={!collapsed}` comes first in the header.

- [ ] **Step 2: Make the address a link.** When the site exists, the header address is an `Anchor` to `siteUrl(site.slug)`, `target="_blank"`, `rel="noopener noreferrer"`, with `ArrowSquareOutIcon`. Without a site, it stays text. Delete the full address below the link field.

- [ ] **Step 3: Run `yarn typecheck && yarn test && yarn build`.** Expected: PASS.

- [ ] **Step 4: Check in the browser.** Collapse the sidebar and load the page again: it stays collapsed. At 375 px width, the burger opens the menu. The preview stays below the header.

- [ ] **Step 5: Commit** `feat(app): collapse the sidebar and link to the website`.
