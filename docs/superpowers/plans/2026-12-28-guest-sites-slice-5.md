# Theme (Guest Sites Slice 5) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Couples pick a preset, an accent colour, a background colour and a font pair, and guests see the theme.

**Architecture:** `packages/blocks/src/theme.ts` holds the presets and turns the `theme` of a document into CSS custom properties. `<SitePage>` puts them in the `style` of its root, so the preview and the guest page are the same. `packages/blocks` also holds the `@font-face` rules. `apps/sites` serves and preloads the font files. The editor changes `document.theme` through the same `edit` function as all other changes.

**Tech Stack:** Node 24, yarn 4, Vite+ 1.0.0, TypeScript 7.0.2, React 19.3.1, Valibot 1.6.0, Hono, Mantine 9.9.0. New: five `@fontsource-variable` packages.

**Spec:** `docs/superpowers/specs/2026-12-28-site-theme-design.md`. The parent spec is `docs/superpowers/specs/2026-11-26-guest-sites-design.md`.

## Global Constraints

- No API change. The only new dependencies are `@fontsource-variable/{jost,cormorant-garamond,nunito-sans,playfair-display,source-sans-3}`, in `packages/blocks`, with exact versions.
- A guest page ships 0 KB of JavaScript, and it asks no third party for a font.
- `packages/blocks` does not import Mantine. Blocks read colours and fonts only from the `--site-*` properties.
- A document without a theme looks the same as before: background `#ffffff`, text `#2b2622`, accent `#9c3d54`, heading `Georgia, serif`, body `system-ui, sans-serif`.
- A theme value goes into CSS only if it is a valid colour or comes from our own lists.
- Edits copy each object that they change. Unknown fields stay in the document, also in `theme`. An edit with no effect gives the same document object.
- UI text says "colour" and "Fonts".
- Write comments, documents, UI text and commit messages in Simplified Technical English: short sentences, active voice, simple tenses, no -ing verbs.
- Test names, file style and comments follow the files next to them. Tests import from `vite-plus/test`. The repository has no DOM tests.
- Run `yarn fmt` before each commit. `yarn typecheck`, `yarn test` and `yarn build` must pass at the root.
- End each commit message with the co-author line that the dispatcher gives you.

## Review Focus

- A stored theme that is `null`, an array, a string, or has a preset named `constructor`: the page shows Classic. Task 1 tests it.
- A stored colour with CSS in it, for example `red;background:url(//x)`: the page uses the preset colour. Task 1 tests it.
- A background of a middle grey, for example `#767676`: the text has a contrast of 4.5 or more. Task 1 tests it.
- A colour that the couple pastes without `#`, in capital letters or with spaces: the editor accepts it. Task 3 tests it.
- A preset after own colours: the own colours go away, and unknown theme fields stay. Task 3 tests it.

---

### Task 1: The theme of a page

**Files:**

- Create: `packages/blocks/src/theme.ts`, `packages/blocks/src/theme.test.ts`
- Modify: `packages/blocks/src/document.ts`, `SitePage.tsx`, `SitePage.module.css`, `index.ts` (all in `packages/blocks/src`)
- Test: `packages/blocks/src/SitePage.test.tsx`

**Interfaces:**

- Produces, all exported from `@dearest/blocks`:

```ts
type PresetId = "classic" | "modern" | "garden" | "evening";
type FontPairId = "georgia" | "jost" | "cormorant" | "playfair";
type ThemeValues = { accent: string; background: string; fonts: FontPairId };
type SiteTheme = ThemeValues & { preset: PresetId };

const THEME_PRESETS: readonly (ThemeValues & { id: PresetId; name: string })[];
const FONT_PAIRS: readonly { id: FontPairId; name: string; heading: string; body: string }[];
function readTheme(document: SiteDocument): SiteTheme;
function isColor(value: unknown): value is string; // "#" and six hexadecimal digits
function contrast(first: string, second: string): number; // WCAG 2 contrast ratio, 1 to 21
function textColor(background: string): string;
function themeStyle(values: ThemeValues): CSSProperties; // the five --site-* properties
```

Values, in this order:

| Preset `id`, `name`  | `background` | `accent`  | `fonts`     |
| -------------------- | ------------ | --------- | ----------- |
| `classic`, `Classic` | `#ffffff`    | `#9c3d54` | `georgia`   |
| `modern`, `Modern`   | `#f6f6f4`    | `#1f4e5f` | `jost`      |
| `garden`, `Garden`   | `#f7f5ec`    | `#4d6b3c` | `cormorant` |
| `evening`, `Evening` | `#1e2433`    | `#e0b872` | `playfair`  |

| Font pair `id`, `name`                            | `heading`                                       | `body`                                            |
| ------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------- |
| `georgia`, `Georgia and the system font`          | `Georgia, serif`                                | `system-ui, sans-serif`                           |
| `jost`, `Jost`                                    | `"Jost Variable", system-ui, sans-serif`        | the same as `heading`                             |
| `cormorant`, `Cormorant Garamond and Nunito Sans` | `"Cormorant Garamond Variable", Georgia, serif` | `"Nunito Sans Variable", system-ui, sans-serif`   |
| `playfair`, `Playfair Display and Source Sans 3`  | `"Playfair Display Variable", Georgia, serif`   | `"Source Sans 3 Variable", system-ui, sans-serif` |

- [ ] **Step 1: Write the failing tests in `theme.test.ts`**

```ts
const withTheme = (theme: unknown): SiteDocument => ({ schemaVersion: 1, theme, pages: [] });
const classic = { preset: "classic", accent: "#9c3d54", background: "#ffffff", fonts: "georgia" };

// gives_classic_for %s
[undefined, null, [], "evening", { font: "serif" }, { preset: "constructor" }, { preset: 5 }];
// each: expect(readTheme(withTheme(theme))).toEqual(classic)
// Also a document with no `theme` key.

// gives_the_values_of_the_preset
expect(readTheme(withTheme({ preset: "evening" }))).toEqual({
  preset: "evening",
  accent: "#e0b872",
  background: "#1e2433",
  fonts: "playfair",
});
// an_override_wins_over_the_preset
expect(readTheme(withTheme({ preset: "evening", accent: "#ABCDEF", fonts: "jost" }))).toEqual({
  preset: "evening",
  accent: "#ABCDEF",
  background: "#1e2433",
  fonts: "jost",
});
// a_bad_value_uses_the_value_of_the_preset: accent and background each get
// "red", "#fff", "#12345g", "#123456;", "red;background:url(//x)", 5, null. fonts gets "arial", "constructor".
// contrast: ("#000000", "#ffffff") is close to 21, equal colours give 1, and the order has no effect.
// text_color: "#ffffff" gives "#2b2622", "#1e2433" gives "#ffffff", "#767676" gives a contrast of 4.5 or more.
// text_is_readable_on_each_grey: for each grey #000000 to #ffffff, contrast(textColor(g), g) >= 4.5
// each_preset_accent_is_readable: contrast(accent, background) >= 4.5 for each preset
```

- [ ] **Step 2: Add the failing tests to `SitePage.test.tsx`**

`a_site_without_a_theme_has_the_classic_look`: the root `style` holds the five values from Global Constraints. `the_theme_sets_the_properties_of_the_page`: a document with `{ preset: "evening" }` gives `--site-color-background:#1e2433`, `--site-color-text:#ffffff` and `--site-color-accent:#e0b872` on the root, for a site with one page and for a site with navigation. `a_bad_theme_does_not_reach_the_style`: the accent `red;background:url(//x)` is not in the HTML.

- [ ] **Step 3: Run `yarn workspace @dearest/blocks test`.** Expected: FAIL, `theme.ts` does not exist.

- [ ] **Step 4: Implement**

- `document.ts`: add `theme?: unknown` to `SiteDocument`, with a comment that `readTheme` checks it. Do not add it to `documentSchema`: the loose object keeps it, and a bad theme must not make the document fail. Add a test to `document.test.ts` that `parseDocument` keeps the theme `"bad"`.
- `theme.ts`: look up the presets and the pairs in the arrays with `find`, not in an object, so an inherited key is not an ID.
- `textColor`: `#2b2622` if its contrast is 4.5 or more, or else `#000000` or `#ffffff`, the one with more contrast.
- `SitePage.tsx`: put `style={themeStyle(readTheme(document))}` on the root `div` of the two return paths.
- `SitePage.module.css`: remove the five `--site-*` declarations from `.site`. `theme.ts` is now their only source.

- [ ] **Step 5: Run `yarn typecheck && yarn test && yarn build` at the root.** Expected: PASS.

- [ ] **Step 6: Commit** with the message `feat(blocks): set the colours and the fonts of a page from its theme`.

---

### Task 2: Self-hosted fonts

**Files:**

- Create: `packages/blocks/src/fonts.css`, `packages/blocks/src/fontFiles.ts`, `apps/sites/src/fonts.test.ts`
- Modify: `packages/blocks/package.json`, `yarn.lock`, `apps/sites/src/server.ts`, `assets.ts`, `pages.tsx`, `apps/app/src/preview/main.tsx`
- Test: `apps/sites/src/assets.test.ts`, `apps/sites/src/app.test.ts`

**Interfaces:**

- Consumes from Task 1: `FONT_PAIRS`, `FontPairId`, `readTheme(document)`.
- Produces: the package exports `./fonts.css` and `./fontFiles`. `fontFiles.ts` exports `PRELOAD_FONTS: Record<FontPairId, string[]>`, the URLs of the basic Latin upright files of a pair. `georgia` has `[]`, `jost` has one URL, and the others have two (heading first).

- [ ] **Step 1: Add the five packages** to the `dependencies` of `@dearest/blocks` with `yarn workspace @dearest/blocks add -E ...`.

- [ ] **Step 2: Write the failing tests**

- `fonts.test.ts`: read `packages/blocks/src/fonts.css` with `readFileSync`. `each_font_of_a_pair_has_a_font_face`: each quoted family in `FONT_PAIRS` has a rule with `font-family` of that name. `each_font_face_swaps`: the number of `font-display: swap` is equal to the number of `@font-face`. `no_font_comes_from_a_third_party`: the file has no `http` and no `url(//`. `preloads_only_the_fonts_of_the_pair`: the lengths of `PRELOAD_FONTS` are 0, 1, 2 and 2, and each URL contains `latin-wght-normal`.
- `assets.test.ts`: `serves_a_font_file`: an entry with `assets: ["jost-abc123.woff2"]` gives the content type `font/woff2`.
- `app.test.ts`: `preloads_the_fonts_of_the_theme`: a site with `{ preset: "evening" }` has two `<link>` tags with `rel="preload"`, `as="font"`, `type="font/woff2"` and a `crossorigin` attribute. `a_site_without_a_theme_preloads_no_font`: the HTML has no `rel="preload"`. Also check that a site with `document: null` has no preload and gives 200.

- [ ] **Step 3: Run `yarn workspace @dearest/sites test`.** Expected: FAIL.

- [ ] **Step 4: Implement**

- `fonts.css`: one `@font-face` for each file: `latin` and `latin-ext`, upright, for the five families, and also italic for the three text fonts (Jost, Nunito Sans, Source Sans 3). That is 16 rules. Copy `font-weight` and `unicode-range` from the CSS files of each package (`index.css`, `wght-italic.css`). Use `src: url("@fontsource-variable/<name>/files/<name>-<subset>-wght-<style>.woff2") format("woff2")`. Start the file with a comment that says why it does not import the CSS of the packages: that CSS has more letter sets, and it makes the CSS of each guest page larger.
- `fontFiles.ts`: import the five `latin-wght-normal.woff2` files as URLs. It is a separate export so that the builder does not load it.
- `server.ts` and `preview/main.tsx`: import `@dearest/blocks/fonts.css` next to `base.css`.
- `assets.ts`: add `".woff2": "font/woff2"`.
- `pages.tsx`: `GuestPage` gets the pair from `readTheme`, and `Page` renders the preload links in `<head>` before the stylesheet. `MessagePage` has no preload.

- [ ] **Step 5: Check the real build.** Run `yarn build`. Then check that:
  - `apps/sites/dist/server` has 16 `.woff2` files, and each URL in its CSS starts with `/to/_assets/`;
  - `loadAssets` of the real `dist/server` folder has the 16 font files. If the manifest does not list them under the server entry, change `loadAssets` and add a test for the real manifest shape. WARNING: never serve `server.mjs`;
  - each preload URL in `server.mjs` is one of these files;
  - `apps/app/dist` also has the fonts, and the CSS of `preview.html` has the `@font-face` rules.

- [ ] **Step 6: Run `yarn typecheck && yarn test && yarn build`.** Expected: PASS.

- [ ] **Step 7: Commit** with the message `feat(sites): serve the fonts of a theme`.

---

### Task 3: The theme section of the editor

**Files:**

- Create: `apps/app/src/site/theme.ts`, `apps/app/src/site/theme.test.ts`, `apps/app/src/site/ThemeSettings.tsx`, `apps/app/src/site/ThemeSettings.module.css`
- Modify: `apps/app/src/site/SiteEditor.tsx`

**Interfaces:**

- Consumes from Task 1: `THEME_PRESETS`, `FONT_PAIRS`, `readTheme`, `isColor`, `contrast`, `themeStyle`, `PresetId`, `ThemeValues`, `SiteTheme`. From Task 2: `@dearest/blocks/fonts.css`.
- Produces:

```ts
function applyPreset(document: SiteDocument, preset: PresetId): SiteDocument;
function changeTheme(document: SiteDocument, changes: Partial<ThemeValues>): SiteDocument;
function colorFromText(text: string): string | null; // "#" and six lower case digits
function isPresetInUse(theme: SiteTheme, preset: PresetId): boolean; // the preset, with no own value
function ThemeSettings(props: {
  theme: SiteTheme;
  disabled: boolean;
  onPreset: (preset: PresetId) => void;
  onChange: (changes: Partial<ThemeValues>) => void;
  onDragging: (dragging: boolean) => void;
}): ReactNode;
```

- [ ] **Step 1: Write the failing tests in `theme.test.ts`**

```ts
const start = { schemaVersion: 1 as const, pages: [], note: "keep" };
const own = {
  ...start,
  theme: { preset: "garden", accent: "#111111", fonts: "jost", note: "keep" },
};

// apply_preset_removes_the_own_values_and_keeps_unknown_fields
expect(applyPreset(own, "evening")).toEqual({
  ...start,
  theme: { preset: "evening", note: "keep" },
});
// apply_the_same_preset_removes_the_own_values
expect(applyPreset(own, "garden")).toEqual({ ...start, theme: { preset: "garden", note: "keep" } });
// apply_preset_with_no_effect_gives_the_same_document
expect(applyPreset(start, "classic")).toBe(start);
// change_theme_adds_the_theme
expect(changeTheme(start, { accent: "#123456" })).toEqual({
  ...start,
  theme: { preset: "classic", accent: "#123456" },
});
// change_theme_keeps_the_other_values
expect(changeTheme(own, { background: "#222222" }).theme).toEqual({
  ...own.theme,
  background: "#222222",
});
// change_theme_with_no_effect_gives_the_same_document
expect(changeTheme(own, { accent: "#111111" })).toBe(own);
// change_theme_replaces_a_bad_theme: the stored themes null, [] and "x" give { preset: "classic", fonts: "jost" }
// the_edits_do_not_change_the_input: compare `own` with a structuredClone from before the edits.
// color_from_text: "9C3D54", " #9c3d54 " and "#9C3D54" give "#9c3d54". "", "#9c3", "red" and "#9c3d5g" give null.
// is_preset_in_use: true for { preset: "garden" }, false for the theme of `own` and for a different preset.
```

- [ ] **Step 2: Run `yarn workspace @dearest/app test`.** Expected: FAIL, `theme.ts` does not exist.

- [ ] **Step 3: Implement `theme.ts`.** "No effect" means that `readTheme` gives equal values before and after the edit. Run the tests. Expected: PASS.

- [ ] **Step 4: Implement `ThemeSettings.tsx`**

- A Mantine `Accordion` with one item, "Theme", closed at the start. Use a border and a radius that match `PageTree`.
- **Presets:** a group with the label "Preset" and four `UnstyledButton`s in two columns. Each button uses `themeStyle` of its preset, so it shows the name in the heading font, on the background and in the text colour of the preset, with a small accent dot (`aria-hidden`). Set `aria-pressed` from `isPresetInUse`. A pressed button has a visible ring, and the focus stays visible.
- **"Accent colour"** and **"Background colour":** one local component around the Mantine `ColorInput` (`format="hex"`, `fixOnBlur={false}`, no eye dropper). The text state is `string | null`: `null` shows the value of the draft. On a change, call `colorFromText`. A good value goes to `onChange`, and the text becomes `null`. A bad value stays in the text with the error `Enter a colour, for example #9c3d54.` On blur, the text becomes `null`.
- **"Fonts":** a `Select` of `FONT_PAIRS` with `allowDeselect={false}`. Each option shows its name in its heading font.
- **Warning:** if `contrast(accent, background)` is less than 4.5, show below the colours, in an element with `role="status"` that is always there: `This accent colour is hard to read on this background. Guests can miss your links.`
- **Drag over the preview:** the iframe takes the pointer events, so a drag in the colour picker can stop there. On `pointerdown` in the colour fields call `onDragging(true)`. React sends the events of the picker portal to the parent. On `pointerup` and `pointercancel` of `window` call `onDragging(false)`. Remove the listeners on unmount.
- `disabled` disables each control.
- Import `@dearest/blocks/fonts.css` in this file.

- [ ] **Step 5: Add it to `SiteEditor.tsx`** between `PageTree` and the page title, with `theme={readTheme(document)}`, `disabled={conflict}`, `edit` for the two changes and `setDragging`. WARNING: the browser keeps no focus or value of the old page here, because the theme applies to all pages. Do not give the section a page key.

- [ ] **Step 6: Run `yarn typecheck && yarn test && yarn build`.** Expected: PASS. Check that `apps/sites/dist/server/server.mjs` does not contain `mantine`.

- [ ] **Step 7: Commit** with the message `feat(app): edit the theme of a website`.
