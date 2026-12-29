# Password Gate (Guest Sites Slice 6) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The couple sets a password, and a visitor without it sees only the gate page.

**Architecture:** The API stores the security level and the password through the settings endpoint. `packages/blocks` gets a `<GatePage>`, which `apps/sites` and the preview use. `apps/sites` checks a cookie before it looks for a page, and `POST /to/<slug>/_unlock` sets the cookie. The editor gets a "Password page" row and a settings form.

**Tech Stack:** API: Rust, axum, SeaORM, utoipa. Web: Node 24, yarn 4, Vite+ 1.0.0, TypeScript 7.0.2, React 19, Hono 4, Mantine 9.9.0. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-28-password-gate-design.md`. The parent spec is `docs/superpowers/specs/2026-11-26-guest-sites-design.md`.

## Global Constraints

- Task 1 is in the repository `dearest.rsvp-api`. Tasks 2 to 5 are in `dearest.rsvp-web`. The branch in each is `feat/guest-sites-slice-6`.
- No new dependency and no database migration.
- A guest page ships 0 KB of JavaScript. `packages/blocks` does not import Mantine.
- WARNING: a response to a visitor without the password never holds the password, or a title, link or block of a page that is not the gate page.
- Never write a password or a response body to a log.
- An open site gives the same HTML and headers as before.
- The password check trims, uses Unicode NFC and ignores case. A site with the level `password` and no password stays locked.
- A password has 1 to 100 characters (Unicode code points) after the trim.
- Edits copy each object that they change. Unknown fields stay in the document. An edit with no effect gives the same document object.
- Write comments, documents, UI text and commit messages in Simplified Technical English: short sentences, active voice, simple tenses, no -ing verbs.
- Test names, file style and comments follow the files next to them. Web tests import from `vite-plus/test`. The web repository has no DOM tests.
- Web: run `yarn fmt` before each commit. `yarn typecheck`, `yarn test` and `yarn build` must pass at the root. API: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings` and `cargo test` must pass.
- End each commit message with the co-author line that the dispatcher gives you.

## Review Focus

- A phone adds a capital letter or a space to the password: the site opens. Task 3 tests it.
- A password with `;`, `=`, an accent or an emoji: the cookie works on the next request. Task 3 tests it.
- A form with a `page` value such as `//evil.com` or `../x`: the redirect stays on the site. Task 3 tests it.
- Two members save at the same time, one the link and one the password: neither save removes the other. Task 1 tests it.
- A guest reloads the page after a wrong password in a new tab (`GET /_unlock`): the guest gets the site, not a 404. Task 3 tests it.

---

### Task 1: Security level and password in the site settings (API)

**Files (in `dearest.rsvp-api`):**

- Modify: `src/sites.rs`, `src/dto.rs`, `src/entities/sites.rs`, `README.md`
- Test: `src/sites.rs` (unit), `tests/sites.rs`, `tests/internal.rs`, `tests/response_shapes.rs`

**Interfaces:**

- Produces: `PUT /tenants/{id}/site/settings` with the body `{ slug?: string | null, security_level?: "open" | "password" | "pin" | null, password?: string | null }`. The `Site` response has a new field `password: string | null`, which is required in the OpenAPI schema (`#[schema(required = true)]`, as `published_at`).
- `pub fn normalize_password(input: &str) -> AppResult<String>` in `src/sites.rs`.

- [ ] **Step 1: Write the failing tests**

Unit tests: `normalize_password_trims` (`"  Sun flower "` gives `"Sun flower"`), `normalize_password_accepts_limits` (`"a"`, 100 times `"é"`), `normalize_password_rejects_bad_input` (`""`, `"   "`, 101 times `"a"`, `"a\u{0}b"`, `"a\nb"` give `InvalidInput`).

Tests in `tests/sites.rs`, with a helper `save_settings(app, cookie, tenant, body: Value)`:

- `password_level_needs_a_password`: `{"security_level": "password"}` on a new site gives 400 `invalid_input`, and the row does not change.
- `password_save_changes_only_the_security`: `{"security_level": "password", "password": " Sunflower "}` gives 200 with `password` `"Sunflower"` and `security_level` `"password"`. The slug, the draft, the published document and the two dates do not change.
- `open_level_keeps_the_password`: after that, `{"security_level": "open"}` gives level `open` with the password `"Sunflower"`, and then `{"security_level": "password"}` gives 200.
- `slug_save_keeps_the_security`: on a password site, `{"slug": "sam-and-alex"}` keeps the level and the password.
- `slug_and_password_saves_at_once_keep_both`: use `tokio::join!` for one slug save and one password save. Both give 200, and the row has both changes.
- `pin_level_gives_400`, `unknown_level_gives_400`, `bad_password_gives_400` (`"   "` and 101 characters). The row does not change.
- `first_save_needs_a_slug`: `{}` and `{"security_level": "open"}` on a wedding with no site give 400 and make no row.
- `first_save_can_set_the_password`: `{"slug": ..., "security_level": "password", "password": "x"}` makes the site with the level `password`.

`tests/internal.rs`: `password_site_gives_the_password` gives `"security_level": "password"` and the password. `tests/response_shapes.rs`: add `"password": null` to the two site bodies.

- [ ] **Step 2: Run `cargo test`.** Expected: FAIL. The tests need Docker for Postgres, if the test harness uses it. Read `README.md` for the command.

- [ ] **Step 3: Implement**

- `SecurityLevel` also derives `Deserialize`.
- `normalize_password`: trim, 1 to 100 `chars()`, no control character.
- `update_site_settings`: validate the body before the transaction. After the lock of the tenant, read the row of the site. The new value of each field is the value of the body, or else the value of the row, or else the default (`open`, no password, no slug). No slug gives `InvalidInput`. The final level `password` with no final password gives `InvalidInput`. The level `pin` in the body gives `InvalidInput`. The upsert then updates `slug`, `security_level` and `password`. Change the comments that say that the update changes only the slug.
- `dto::Site` has no `Debug`, or remove it, so that a log statement cannot print the password.
- `README.md`: the settings row says which fields the body has, and that the API does not change a field that is not in the body.

- [ ] **Step 4: Run the three commands of Global Constraints.** Expected: PASS.

- [ ] **Step 5: Commit** with the message `feat: set the security level and the password of a site`.

---

### Task 2: The gate page component

**Files:**

- Create: `packages/blocks/src/GatePage.tsx`, `packages/blocks/src/GatePage.module.css`, `packages/blocks/src/GatePage.test.tsx`
- Modify: `packages/blocks/src/document.ts`, `packages/blocks/src/index.ts`
- Test: `packages/blocks/src/document.test.ts`

**Interfaces:**

- Produces, exported from `@dearest/blocks`:

```ts
/** The page that a visitor without the password sees. The first gate page wins. */
function gatePage(document: SiteDocument): SitePageData | undefined;

function GatePage(props: {
  name: string;
  document: SiteDocument;
  action: string; // the URL that gets the form
  pageSlug: string; // the page that the visitor asked for; "" for Home
  failed?: boolean; // true after a wrong password
}): ReactNode;
```

- [ ] **Step 1: Write the failing tests**

`document.test.ts`: `gate_page_gives_the_first_gate_page`, `gate_page_gives_nothing_without_a_gate_page`.

`GatePage.test.tsx`, with a document that has a gate page (one text block "Welcome"), Home and Travel (each with a text block), and the theme `evening`:

- `shows_the_names_the_text_and_the_form`: one `h1` with the names, the gate heading, and `<form method="post" action="/x/_unlock">` with an input `name="password"`, a hidden input `name="page"` with the value `travel`, and a submit button "Open the website".
- `shows_nothing_of_the_other_pages`: the HTML has no `<nav`, no title and no block text of Home and Travel, and not the title of the gate page.
- `shows_the_form_without_a_gate_page`: a document with no pages still has the names and the form.
- `uses_the_theme`: the root has `--site-color-background:#1e2433`.
- `shows_the_error_after_a_wrong_password`: with `failed`, the text "That password is not correct. Try again." has `role="alert"`, and the input has `aria-invalid="true"` and `aria-describedby` with the ID of the text. Without `failed`, none of them is there.
- `skips_a_block_that_does_not_parse`.

- [ ] **Step 2: Run `yarn workspace @dearest/blocks test`.** Expected: FAIL.

- [ ] **Step 3: Implement**

- Reuse the root and title classes of `SitePage.module.css`, `themeStyle(readTheme(document))`, `parseBlock` and `renderBlock`. If you share the root element with `SitePage`, its HTML must not change.
- The input is `type="text"` with a visible `<label>` "Password", `required`, `autoComplete="off"`, `autoCapitalize="none"`, `autoCorrect="off"` and `spellCheck={false}`. A comment says why: the password is a shared handshake, and a guest types it on a phone. It has `autoFocus` only after a wrong password.
- CSS: the form is one column in the centre. The input and the button are 44 px high or more, and the font size of the input is 1rem or more, or iOS zooms. Colours come only from `--site-*` and `currentColor`. The focus outline is the same as the outline of the menu button.

- [ ] **Step 4: Run `yarn typecheck && yarn test && yarn build`.** Expected: PASS.

- [ ] **Step 5: Commit** with the message `feat(blocks): add the gate page with the password form`.

---

### Task 3: The gate on the guest site

**Files:**

- Create: `apps/sites/src/password.ts`, `apps/sites/src/password.test.ts`, `apps/sites/src/gate.test.ts`
- Modify: `apps/sites/src/app.tsx`, `apps/sites/src/pages.tsx`, `README.md`
- Test: `apps/sites/src/app.test.ts` (only the tests that say that a password site gives 404)

**Interfaces:**

- Consumes from Task 2: `GatePage`.
- Produces: `isPassword(site: PublishedSite, given: string | undefined): boolean` in `password.ts`. `GuestGatePage({ site, siteSlug, pageSlug, failed, cssHref })` in `pages.tsx`.

- [ ] **Step 1: Write the failing tests**

`password.test.ts`: for the password `"Sunflower"`, the values `"sunflower"`, `" SUNFLOWER "` pass, and `"sun flower"`, `""`, `undefined` do not. `"Zoë"` in NFC and in NFD are equal. A site with the password `null`, `""` or `"  "` rejects each value, also `""`.

`gate.test.ts`, with a password site (password `"Sun; flower=é🌻"`, a gate page, Home, Travel):

- `a_visitor_gets_the_gate_page %s` for `/to/alex-and-sam`, `/to/alex-and-sam/travel`, `/to/alex-and-sam/unknown`: 200, `Cache-Control: private, no-store`, `X-Robots-Tag: noindex`, no `ETag`, the gate text, no `<script`, and no text, title or link of the other pages. The password is not in the HTML. The title is the names. The bodies of an unknown page and a known page differ only in the hidden `page` value.
- `if_none_match_does_not_skip_the_gate`: with `If-None-Match: *` and with the ETag of the open site, the response is the gate page with 200.
- `the_password_sets_the_cookie_and_redirects`: POST `password= SUN; FLOWER=É🌻 &page=travel` as `application/x-www-form-urlencoded` gives 303 to `/to/alex-and-sam/travel`. `Set-Cookie` has `Path=/to/alex-and-sam`, `HttpOnly`, `Secure`, `SameSite=Lax` and `Max-Age=7776000`. A GET with this cookie gives the page Travel, with `private, no-store`, `X-Robots-Tag: noindex` and no `ETag`. The same cookie with a different password of the site gives the gate page.
- `after_the_unlock_an_unknown_page_gives_404`.
- `a_wrong_password_shows_the_error`: 403, the error text, `private, no-store`, no `Set-Cookie`, and the hidden `page` value stays.
- `a_bad_page_value_goes_to_home %s` for `//evil.com`, `../x`, `_gate`, `https://evil.com`, and no value: the redirect is to `/to/alex-and-sam`.
- `a_bad_form_shows_the_error`: a POST with no body, with a file as the password (multipart), and with a broken multipart body gives 403 and the gate page.
- `a_large_form_gives_413`: a body of 20 KB.
- `an_open_site_needs_no_password`: POST gives 303 to the page, with no cookie. GET pages have no `X-Robots-Tag`.
- `get_unlock_goes_to_the_site`: GET `/to/alex-and-sam/_unlock` gives 302 to `/to/alex-and-sam`.
- `unlock_of_a_site_that_is_not_there`: `missing` and the level `pin` give 404, `unavailable` gives 503, and a bad slug gives 404 with no fetch.
- `a_password_site_without_a_document_shows_the_form`: `document: null` gives the gate page with 200.
- `a_site_with_no_password_stays_locked`: the level `password` with `password: null`, and a POST with `password=`: 403.

- [ ] **Step 2: Run `yarn workspace @dearest/sites test`.** Expected: FAIL.

- [ ] **Step 3: Implement**

- `sitePage`: after `getSite`, a level that is not `open` or `password` gives 404. For the level `password` with no valid cookie, return the gate page before the code looks for the page and before the ETag check. Behind the gate, use the private headers on the page and on its 404.
- Use `getCookie`, `setCookie` (from `hono/cookie`) and `bodyLimit` (from `hono/body-limit`, 16 KB). The cookie name is `dearest_gate`, and its value is the password of the site. `parseBody` can throw: then use an empty form.
- Register the `_unlock` routes before `/to/:slug/:page`. Make the redirect only from a slug that passes `isSlug` and a page that passes `isPageSlug`.
- Change the WARNING at the top of `app.tsx`, and the comment "A locked site looks the same as a missing site", to the new rules.
- `README.md`: the text about `apps/sites` says what a password site shows.

- [ ] **Step 4: Run `yarn typecheck && yarn test && yarn build`.** Expected: PASS.

- [ ] **Step 5: Commit** with the message `feat(sites): show the gate page of a site with a password`.

---

### Task 4: The password page in the editor and the preview

**Files:**

- Modify: `apps/app/src/site/draft.ts`, `PageTree.tsx`, `SiteEditor.tsx` (all in `apps/app/src/site`), `apps/app/src/preview/message.ts`, `apps/app/src/preview/main.tsx`, `apps/app/src/pages/WebsitePage.tsx` if necessary
- Test: `apps/app/src/site/draft.test.ts`, `apps/app/src/preview/message.test.ts`

**Interfaces:**

- Consumes from Task 2: `gatePage(document)`, `GatePage`.
- Produces: the block edits of `draft.ts` also work for the gate page. `previewPage` gives the gate page for its ID.

- [ ] **Step 1: Write the failing tests**

- `draft.test.ts`: a block edit of the gate page changes only that page. A second gate page and a page that guests cannot open continue to give the same document object. Change the old test that says that a gate edit has no effect.
- `message.test.ts`: `gives the gate page for its ID`. An unknown ID gives Home.

- [ ] **Step 2: Run `yarn workspace @dearest/app test`.** Expected: FAIL.

- [ ] **Step 3: Implement**

- `pages.ts` does not change: the couple cannot rename, move or remove the gate page.
- `PageTree`: a new prop `gate: SitePageData | undefined`. If it is there, the last row, after "Add page", is "Password page" with a lock icon and no handle.
- `SiteEditor`: for the gate page, the title is "Password page", and there is no `PageSettings` and no "Remove page". Below the title, show "Everyone with the link can see this page." If the level of the site is not `password`, also show "Guests see it only when the website has a password." The level comes from the latest `site`, as `siteSlug` does, not from the start copy. The text for no blocks is "This page shows only your names and the password form. Add text to tell guests more."
- `preview/main.tsx`: render `GatePage` for the gate page, with `action=""` and `pageSlug=""`. Stop the `submit` event, so the form does nothing.

- [ ] **Step 4: Run `yarn typecheck && yarn test && yarn build`.** Expected: PASS.

- [ ] **Step 5: Commit** with the message `feat(app): edit the password page of a website`.

---

### Task 5: The access settings in the builder

**Files:**

- Create: `apps/app/src/site/access.ts`, `apps/app/src/site/access.test.ts`, `apps/app/src/site/AccessSettings.tsx`
- Modify: `apps/app/src/api/sites.ts`, `apps/app/src/pages/WebsitePage.tsx`, `README.md`
- Test: `apps/app/src/api/sites.test.ts`

**Interfaces:**

- Consumes from Task 1: the settings body and `Site.password`. Make the types from the local API: `OPENAPI_URL=http://localhost:3000/openapi.json yarn api:generate`. The dispatcher starts the API. Git ignores the generated files.
- Produces:

```ts
type SiteSettings = { slug?: string; security_level?: "open" | "password"; password?: string };
function saveSiteSettings(tenantId: string, input: SiteSettings): Promise<Site>;
function passwordError(text: string): string | null; // access.ts
function AccessSettings(props: { tenantId: string; site: Site }): ReactNode;
```

- [ ] **Step 1: Write the failing tests**

- `access.test.ts`: `""` and `"  "` give "Enter a password.". 101 characters give "Use 100 characters or less.". `" a "`, 100 times `"🌻"` and `` ` ${"a".repeat(100)} ` `` give `null`.
- `sites.test.ts`: `save_sends_the_password_without_the_slug`: the body is `{"security_level":"password","password":"sunflower"}`.

- [ ] **Step 2: Run `yarn workspace @dearest/app test`.** Expected: FAIL.

- [ ] **Step 3: Implement**

- `AccessSettings` shows below the link form, only if the site exists. It has a Mantine `Radio.Group` "Who can see the website" with "Anyone with the link" and "Only guests with the password". The second option shows a `TextInput` "Password" (visible text, no auto capital letters, no spell check) with the description "Guests who used the old password must enter the new one." only if the site has a password now. "Save" sends no slug. For "Anyone with the link", it sends only the level.
- "Copy" uses the Mantine `CopyButton` and copies the saved password. It shows only if the saved level is `password` and the field has the saved password.
- After a save, show "Saved. Guests see the change in 30 seconds or less." with `role="status"` until the next edit. An error shows an `AppAlert` "Could not save who can see the website", as in the link form.
- The field shows the saved value after a save, because the API trims it. For a site with the level `pin`, select no option.
- `README.md`: add who can see the website to the row of `/w/$tenantId/website`.

- [ ] **Step 4: Run `yarn typecheck && yarn test && yarn build`.** Expected: PASS.

- [ ] **Step 5: Commit** with the message `feat(app): set who can see a website`.

---

## Final check

With the local API, `yarn dev` and `yarn workspace @dearest/sites dev`: set a password, open the site, try a wrong password, unlock from a page link, change the password, and select "Anyone with the link" again. Check the gate page at phone width and in the preview.

## Deploy

Merge and deploy the API pull request first. The CI of the web pull request fails until the deployed API has the new fields.
