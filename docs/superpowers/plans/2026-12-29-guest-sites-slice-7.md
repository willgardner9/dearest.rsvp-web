# Link Previews (Guest Sites Slice 7) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A link to a guest site shows the couple's names and the wedding date in WhatsApp, iMessage and other apps.

**Architecture:** The API stores `tenants.wedding_date` and gets an endpoint that saves the name and the date. The internal endpoint also gives the date. `apps/sites` writes Open Graph tags into each page. The builder gets a "Wedding details" page.

**Tech Stack:** API: Rust, axum, SeaORM, utoipa, chrono. Web: Node 24, yarn 4, Vite+ 1.0.0, TypeScript 7.0.2, React 19, Hono 4, Mantine 9.9.0. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-29-link-previews-design.md`. The parent spec is `docs/superpowers/specs/2026-11-26-guest-sites-design.md`.

## Global Constraints

- Task 1 is in the repository `dearest.rsvp-api`. Tasks 2 and 3 are in `dearest.rsvp-web`. The branch in each is `feat/guest-sites-slice-7`.
- No new dependency.
- A guest page ships 0 KB of JavaScript.
- WARNING: a response to a visitor without the password never holds the password, or a title, link or block of a page that is not the gate page.
- Never write a password or a response body to a log.
- The wedding date is a calendar day (`YYYY-MM-DD`). Never convert it with a local time zone.
- A wedding name has 1 to 200 characters (Unicode code points) after the trim. A wedding date has a year from 2000 to 2100.
- Write comments, documents, UI text and commit messages in Simplified Technical English: short sentences, active voice, simple tenses, no -ing verbs.
- Test names, file style and comments follow the files next to them. Web tests import from `vite-plus/test`. The web repository has no DOM tests.
- Web: run `yarn fmt` before each commit. `yarn typecheck`, `yarn test` and `yarn build` must pass at the root. API: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings` and `cargo test` must pass.
- End each commit message with the co-author line that the dispatcher gives you.

## Review Focus

- A client sends only the name to `PUT /tenants/{id}`: the API gives 400 and does not remove the date. Task 1 tests it.
- A preview app asks for a locked page `/travel` or an unknown page: the tags do not show if the page exists. Task 2 tests it.
- The server runs in a time zone west of UTC: the day in the preview does not change. Task 2 tests it.
- The couple changes only the date on an open site: a browser with the old ETag gets the new page. Task 2 tests it.
- A name with `"` or `<`: the tag stays valid HTML. Task 2 tests it.

---

### Task 1: The wedding date and the endpoint to save it (API)

**Files (in `dearest.rsvp-api`):**

- Create: `migration/src/m20261229_000001_add_wedding_date.rs`
- Modify: `migration/src/lib.rs`, `src/entities/tenants.rs`, `src/dto.rs`, `src/tenants.rs`, `src/internal.rs`, `src/openapi.rs` (the two route lists in its tests), `README.md`
- Test: `tests/tenants.rs`, `tests/internal.rs`, `tests/response_shapes.rs`

**Interfaces:**

- Produces: `PUT /tenants/{tenant_id}` with the operation ID `updateTenant` and the body `{ name: string, wedding_date: string | null }`. Both fields are required, in the OpenAPI schema too. It gives 200 with `Tenant`.
- `Tenant` is now `{ id, name, wedding_date: string | null }`, also from `createTenant` and `getTenant`. `wedding_date` is required in the schema (`#[schema(required = true)]`).
- `GET /internal/sites/{slug}` has a new field `wedding_date: string | null`.

- [ ] **Step 1: Write the failing tests**

`tests/tenants.rs`, with a helper `update_tenant(app, cookie, id, body: Value)`:

- `member_can_change_the_name_and_the_date`: `{"name": "  Sam & Alex ", "wedding_date": "2027-06-12"}` gives 200 with `{"id": id, "name": "Sam & Alex", "wedding_date": "2027-06-12"}`. `GET /tenants/{id}` gives the same body. `GET /auth/me` has the new `tenant_name`.
- `null_removes_the_date`: after a save with a date, `"wedding_date": null` gives 200 with `null`.
- `update_needs_both_fields`: `{"name": "X"}` and `{"wedding_date": "2027-06-12"}` give 400 `invalid_input`. The saved name and date do not change.
- `update_rejects_bad_input`: a blank name, a name of 201 characters, and the dates `""`, `"2027-02-30"`, `"12/06/2027"`, `"1999-12-31"`, `"2101-01-01"` and `"2027-06-12T00:00:00Z"` give 400. The saved name and date do not change.
- `update_accepts_the_date_limits`: `"2000-01-01"` and `"2100-12-31"` give 200.
- `non_member_cannot_update`: 404 `not_found`, and the row does not change. A request without a session gives 401.

`tests/internal.rs`: add `"wedding_date": null` to `published_site_body`. New test `gives_the_wedding_date_without_a_publish`: after `PUT /tenants/{id}`, the internal body has the new name and `"wedding_date": "2027-06-12"`, and `published_at` does not change.

`tests/response_shapes.rs` and `member_can_read_tenant_and_members`: add `"wedding_date": null` to each tenant body.

- [ ] **Step 2: Run `cargo test`.** Expected: FAIL. Read `README.md` for how the tests get Postgres.

- [ ] **Step 3: Implement**

- Migration: `ALTER TABLE tenants ADD COLUMN wedding_date date;`. `down` drops the column. Follow the sites migration.
- Entity: `pub wedding_date: Option<Date>`.
- `UpdateTenantBody { name: String, wedding_date: Option<NaiveDate> }`. Serde gives `None` for an `Option` field that is not in the body. Use `#[serde(deserialize_with = "Option::deserialize")]`, so that a missing field is an error. A comment says why.
- `update_tenant` uses `TenantMember` and `ApiJson`. It validates the name with `validate_text` and `MAX_TENANT_NAME_LEN`, and the year of the date with `2000..=2100`. It also sets `updated_at`. Its error list in `utoipa::path` has 400, 401, 403 (`forbidden_origin, email_not_verified`), 404 and 500.
- Make a `Tenant` from a `tenants::Model` in one place (`impl From<tenants::Model> for Tenant`). The three handlers use it.
- `README.md`: a new row for the endpoint, and the wedding date in the row of the internal endpoint.

- [ ] **Step 4: Run the three commands of Global Constraints.** Expected: PASS.

- [ ] **Step 5: Commit** with the message `feat: set the name and the date of a wedding`.

---

### Task 2: Open Graph tags on the guest site

**Files:**

- Create: `apps/sites/src/weddingDate.ts`, `apps/sites/src/weddingDate.test.ts`
- Modify: `apps/sites/src/siteSource.ts`, `apps/sites/src/pages.tsx`, `apps/sites/src/app.tsx` (only `etagOf`), `README.md` if it describes the guest pages
- Test: `apps/sites/src/siteSource.test.ts`, `apps/sites/src/app.test.ts`, `apps/sites/src/gate.test.ts`

**Interfaces:**

- Consumes from Task 1: the field `wedding_date: string | null` of the internal body.
- Produces:

```ts
// weddingDate.ts
export function parseWeddingDate(value: unknown): string | null; // a real day as YYYY-MM-DD, or null
export function formatWeddingDate(date: string): string; // "Saturday 12 June 2027"
// siteSource.ts
type PublishedSite = { /* as before */ weddingDate: string | null };
```

- [ ] **Step 1: Write the failing tests**

`weddingDate.test.ts`:

- `parse_accepts_a_real_day`: `"2027-06-12"` and `"2028-02-29"` give the same text.
- `parse_rejects %s`: `"2027-02-29"`, `"2027-13-01"`, `"2027-6-1"`, `"12/06/2027"`, `"2027-06-12T00:00:00Z"`, `""`, `null`, `undefined`, `5` give `null`.
- `format_gives_the_day_in_words`: `"2027-06-12"` gives `"Saturday 12 June 2027"`, and `"2027-01-01"` gives `"Friday 1 January 2027"`.
- `format_ignores_the_time_zone_of_the_server`: with `vi.stubEnv("TZ", "America/Los_Angeles")`, `"2027-06-12"` gives the same text. Remove the stub after the test.

`siteSource.test.ts`: `maps_the_wedding_date`: `wedding_date: "2027-06-12"` gives `weddingDate: "2027-06-12"`. `a_body_without_a_valid_date_still_gives_the_site`: a missing field and `"soon"` give `kind: "found"` with `weddingDate: null`. Add `weddingDate: null` to the shared `found` value.

`app.test.ts`, with `weddingDate: null` in the shared site:

- `home_has_the_preview_tags`: with the date `"2027-06-12"`, the head has `<meta property="og:type" content="website"/>`, `<meta property="og:title" content="Alex &amp; Sam"/>` and `<meta property="og:description" content="Saturday 12 June 2027"/>`.
- `a_page_has_its_title_in_the_preview`: `/to/alex-and-sam/travel` has `og:title` `Travel – Alex &amp; Sam`. Put it in the `pages` group, and use the title of its document.
- `a_site_without_a_date_has_no_description`: `og:title` is there, `og:description` is not.
- `escapes_the_name_in_the_tags`: the name `"><script>alert(1)</script>` gives no `<script` and no unescaped `"` in the tag.
- `an_error_page_has_no_preview_tags`: `missing` and `unavailable` give HTML without `og:`.
- `a_new_date_changes_the_etag`: the ETag with no date, with `"2027-06-12"` and with `"2027-06-13"` are three different values.

`gate.test.ts`, with the date `"2027-06-12"` in the shared site:

- `a_locked_page_shows_only_the_names_and_the_date %s` for Home, `/travel` and `/unknown`: `og:title` is `Alex &amp; Sam`, `og:description` is the day in words, and there is one tag of each. No page title is in the HTML.
- `after_the_unlock_a_page_has_its_title_in_the_preview`.

- [ ] **Step 2: Run `yarn workspace @dearest/sites test`.** Expected: FAIL.

- [ ] **Step 3: Implement**

- `parseWeddingDate`: check the pattern, then compare with the ISO text of the UTC date, because JavaScript changes `2027-02-30` to 2 March.
- `formatWeddingDate`: `Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })`.
- `Page` in `pages.tsx` gets an optional prop for the description and shows the tags only for `GuestPage` and `GuestGatePage`. `og:title` always has the same text as `<title>`. `MessagePage` has no tags.
- `etagOf` also hashes the wedding date.

- [ ] **Step 4: Run `yarn typecheck && yarn test && yarn build`.** Expected: PASS.

- [ ] **Step 5: Commit** with the message `feat(sites): show the names and the date in link previews`.

---

### Task 3: The wedding details page in the builder

**Files:**

- Create: `apps/app/src/weddingDetails.ts`, `apps/app/src/weddingDetails.test.ts`, `apps/app/src/pages/WeddingDetailsPage.tsx`, `apps/app/src/api/tenants.test.ts`
- Modify: `apps/app/src/api/tenants.ts`, `apps/app/src/router.tsx`, `apps/app/src/components/WeddingLayout.tsx`, `README.md`

**Interfaces:**

- Consumes from Task 1: `updateTenant` and `Tenant.wedding_date`. Make the types from the local API: `OPENAPI_URL=http://localhost:3000/openapi.json yarn api:generate`. The dispatcher starts the API. Git ignores the generated files.
- Produces:

```ts
// api/tenants.ts
type TenantDetails = { name: string; wedding_date: string | null };
function saveTenant(tenantId: string, input: TenantDetails): Promise<Tenant>;
function useSaveTenant(tenantId: string); // a mutation with TenantDetails
// weddingDetails.ts
function weddingNameError(text: string): string | null;
function weddingDateError(text: string): string | null; // "" is valid
```

- [ ] **Step 1: Write the failing tests**

- `weddingDetails.test.ts`: `weddingNameError` gives "Enter a wedding name." for `""` and `"  "`, "Use 200 characters or less." for 201 characters, and `null` for `" a "` and 200 times `"🌻"`. `weddingDateError` gives `null` for `""`, `"2000-01-01"` and `"2100-12-31"`, and "Enter a year from 2000 to 2100." for `"1999-12-31"`, `"2101-01-01"` and `"0027-06-12"`.
- `api/tenants.test.ts`, in the style of `sites.test.ts`: `save_sends_the_name_and_the_date`: a PUT to `http://api.test/tenants/t1` with the body `{"name":"Alex & Sam","wedding_date":"2027-06-12"}`. `save_sends_null_for_no_date`.

- [ ] **Step 2: Run `yarn workspace @dearest/app test`.** Expected: FAIL.

- [ ] **Step 3: Implement**

- `useSaveTenant`: on success, set the query data of `tenantKeys.detail(tenantId)`, and call `refreshMeAfterSuccess`, because the menus read the name from `me`.
- Route `/w/$tenantId/details`. The menu group "Settings" has "Wedding details" above "Members", with a Phosphor icon and the same props as "Members".
- `WeddingDetailsPage`: the title "Wedding details", then a form with a `key` of the tenant ID. Load and error states follow `WebsitePage`, with the error title "Could not load the wedding details".
- The form follows `AccessSettings`: a new saved value from a different member replaces the fields only if the form has no edit, a save shows the saved values, and an edit removes the message of the last save.
- Fields: `TextInput` "Wedding name" (required), and `TextInput` "Wedding date" with `type="date"`, `min="2000-01-01"`, `max="2100-12-31"` and no required mark. An empty date sends `null`. Below the fields: "Link previews show the name and the date, also when the website has a password."
- "Save" shows "Saved. Guests see the change in 30 seconds or less." with `role="status"`. An error shows an `AppAlert` "Could not save the wedding details".
- `README.md`: add a row for `/w/$tenantId/details`.

- [ ] **Step 4: Run `yarn typecheck && yarn test && yarn build`.** Expected: PASS.

- [ ] **Step 5: Commit** with the message `feat(app): set the name and the date of a wedding`.

---

## Final check

With the local API, `yarn dev` and `yarn workspace @dearest/sites dev`: set a date, and read the tags of Home, of a page and of a locked page with `curl`. Remove the date, and change the name. Make sure that the menu and the guest site show the new name. Check the page at phone width.

## Deploy

Merge and deploy the API pull request first. The CI of the web pull request fails until the deployed API has the new endpoint.
