# Guest List Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A wedding member adds parties of guests with typed or pasted lines, and sees, searches, edits and deletes them on one page.

**Architecture:** The API gets the tables `parties` and `guests` and four routes under `/tenants/{tenant_id}/parties`. The builder gets a pure parser for the lines, pure helpers for the list, and the page `/w/$tenantId/guests`. The guest sites do not change.

**Tech Stack:** API: Rust, axum, SeaORM, utoipa. Web: Vite+, TypeScript 7.0.2, React 19, Mantine 9.9.0, TanStack Query and Router.

**Spec:** `docs/superpowers/specs/2026-12-29-guest-list-design.md`

## Global Constraints

- Task 1 is in `dearest.rsvp-api`. Tasks 2 to 4 are in `dearest.rsvp-web`. The branch in each is `feat/guest-list`, from the latest `origin/main`.
- No new dependency.
- Limits: name 1 to 100 characters, email 254, phone 40, address 500, 1 to 50 guests in a party, 1 to 500 parties in one `POST`. Count Unicode code points after the trim.
- The guest list is never on the internal port or on the guest sites. Never write guest details to a log.
- A failed save never loses the typed text. A paste with many lines never saves without a preview.
- Write comments, documents, UI text and commit messages in Simplified Technical English.
- Test names, file style and comments follow the files next to them. Web tests import from `vite-plus/test`. The web repository has no DOM tests.
- Web: run `yarn fmt` before each commit. `yarn typecheck`, `yarn test` and `yarn build` must pass at the root. API: `cargo fmt --all --check`, `cargo clippy --workspace --all-targets -- -D warnings` and `cargo test --workspace` must pass.
- Do not push, open a pull request, merge or deploy without a yes from the product owner.

## Review Focus

- The largest allowed paste (500 parties of 50 guests) has more values than one Postgres statement can bind (65,535). It must save. Task 1 tests it.
- A `PUT` names a guest of a different party, or names one guest two times: 400, and no guest changes. Task 1 tests it.
- A copy of one spreadsheet row ends with a line break: it is one line, so the page stays on the one-line field. Task 2 tests it.
- An email with many digits, such as `amy19901225@x.com`: the digits are not a phone number. Task 2 tests it.
- A search for `07700900123` finds the stored `07700 900123`. Task 3 tests it.

---

### Task 1: Store parties and guests (API)

**Files (in `dearest.rsvp-api`):**

- Create: `migration/src/m20261229_000002_create_guest_tables.rs`, `src/entities/parties.rs`, `src/entities/guests.rs`, `src/parties.rs`
- Modify: `migration/src/lib.rs`, `src/entities/mod.rs`, `src/entities/prelude.rs`, `src/entities/tenants.rs` (relation), `src/dto.rs`, `src/lib.rs`, `src/openapi.rs` (router, and the two route lists in its tests), `README.md`
- Test: `tests/parties.rs`, `tests/response_shapes.rs`

**Interfaces:**

- Produces these DTOs. Each nullable field is required in the schema (`#[schema(required = true)]`).
  - `Party { id: Uuid, address: Option<String>, guests: Vec<Guest> }`
  - `Guest { id: Uuid, name: String, email: Option<String>, phone: Option<String> }`
- Produces these bodies. A missing nullable field is an error, as in `UpdateTenantBody`.
  - `CreatePartiesBody { parties: Vec<NewParty> }`, `NewParty { address, guests: Vec<NewGuest> }`, `NewGuest { name, email, phone }`
  - `UpdatePartyBody { address, guests: Vec<GuestInput> }`, `GuestInput { id: Option<Uuid>, name, email, phone }`

| Route                                            | Operation ID    | Success          |
| ------------------------------------------------ | --------------- | ---------------- |
| `GET /tenants/{tenant_id}/parties`               | `listParties`   | 200 `Vec<Party>` |
| `POST /tenants/{tenant_id}/parties`              | `createParties` | 201 `Vec<Party>` |
| `PUT /tenants/{tenant_id}/parties/{party_id}`    | `updateParty`   | 200 `Party`      |
| `DELETE /tenants/{tenant_id}/parties/{party_id}` | `deleteParty`   | 204, no body     |

- [ ] **Step 1: Make the branch**

Run `git fetch origin && git switch --no-track -c feat/guest-list origin/main`. The working tree must be clean first.

- [ ] **Step 2: Write the failing tests**

`tests/parties.rs`, with helpers `list`, `create`, `update` and `delete` in the style of `tests/tenants.rs`:

- `list_is_empty_before_the_first_party`: 200 with `[]`.
- `create_keeps_the_order_of_parties_and_guests`: two parties in one body, then one more. `GET` gives the three in that order, with the guests in body order.
- `create_cleans_the_fields`: `" John "`, `" John@X.com "`, `" 07700 900123 "` and address `"  "` give `"John"`, `"john@x.com"`, `"07700 900123"` and `null`. A blank email or phone also gives `null`.
- `create_is_all_or_nothing`: a good party and a party with a blank name give 400 `invalid_input`. `GET` gives `[]`.
- `create_rejects_bad_input`: 0 parties, 501 parties, 0 guests, 51 guests, a name of 101 characters, the email `"john"`, a phone of 41 characters, an address of 501 characters, and a guest without the `email` field each give 400.
- `the_largest_create_saves`: 500 parties of 50 guests with the name `"A"` give 201. The `guests` table has 25,000 rows.
- `update_keeps_guest_ids`: start with John and Amanda. Send Amanda with her ID and a new name, then a new guest with `id: null`. The response has Amanda's ID first, then a new ID. John is gone. `GET` agrees.
- `update_rejects_a_wrong_guest_id`: a guest ID of a different party, an unknown ID, and the same ID two times give 400. The two parties do not change.
- `update_needs_a_guest`: `guests: []` gives 400.
- `delete_removes_the_party_and_its_guests`: 204. The `guests` table has no row of the party. A second delete gives 404.
- `non_member_gets_404_on_party_routes`: all four routes give 404 and change nothing.
- `a_party_of_a_different_wedding_gives_404`: one user has two weddings. `PUT` and `DELETE` through the wrong wedding give 404 and change nothing.
- `no_session_gives_401`.

`tests/response_shapes.rs`: `party_body_has_party_shape` pins the full body of `createParties`, with redacted IDs.

- [ ] **Step 3: Run the tests and see them fail**

Run: `docker compose up -d db && cargo test --test parties`
Expected: FAIL, 404 on each route.

- [ ] **Step 4: Write the migration and the entities**

```sql
CREATE TABLE parties (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL REFERENCES tenants (id) ON DELETE CASCADE,
    address text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX parties_tenant_id_idx ON parties (tenant_id);
CREATE TABLE guests (
    id uuid PRIMARY KEY,
    party_id uuid NOT NULL REFERENCES parties (id) ON DELETE CASCADE,
    position integer NOT NULL,
    name text NOT NULL,
    email text,
    phone text
);
CREATE INDEX guests_party_id_idx ON guests (party_id);
```

`down` drops `guests`, then `parties`. The entities follow `src/entities/sites.rs`.

- [ ] **Step 5: Write `src/parties.rs` with `pub fn tenant_routes() -> OpenApiRouter<AppState>`**

- Merge it in `src/openapi.rs` next to `sites::tenant_routes()`. Each handler takes `TenantMember`. Follow the `utoipa::path` style of `src/tenants.rs`.
- Validate the full body before the first write. Use `validate_name`, `normalize_email` and `validate_text`.
- IDs are `Uuid::now_v7()`, made in body order. Order parties by `id` and guests by `position`.
- `createParties` uses one transaction. It inserts at most 1,000 guest rows in each statement.
- `updateParty` uses one transaction. It finds the party by `id` and `tenant_id` with a row lock, checks the guest IDs, deletes the guests that are not in the body, updates or inserts the others, and sets `updated_at`.

- [ ] **Step 6: Run all checks**

Run: `cargo fmt --all --check && cargo clippy --workspace --all-targets -- -D warnings && cargo test --workspace`
Expected: PASS.

- [ ] **Step 7: Update `README.md`**

Add the four routes and the migration to their tables. In "Roll back the API", make `m20261229_000002_create_guest_tables` the last migration. Its `down` deletes all guests and parties. Correct each step and warning that names the last migration.

- [ ] **Step 8: Commit**

```bash
git add migration src tests README.md
git commit -m "feat: store the parties and the guests of a wedding"
```

---

### Task 2: Read typed lines (web)

**Files (in `dearest.rsvp-web`):**

- Create: `apps/app/src/guests/parseParties.ts`
- Test: `apps/app/src/guests/parseParties.test.ts`

**Interfaces:**

- Produces:

```ts
export type ParsedGuest = { name: string; email: string | null; phone: string | null };
export type ParsedLine = { line: number; guests: ParsedGuest[]; error: string | null };
export function parseLines(text: string): ParsedLine[]; // no entry for an empty line
export function hasManyLines(text: string): boolean; // two or more lines that are not empty
export const MAX_PARTIES = 500;
```

`line` starts at 1 and counts empty lines. `guests` is `[]` if `error` is not `null`.

The algorithm for one line:

1. Split at each comma and tab. Ignore an empty part.
2. In a part, replace `<` and `>` with a space. Take out each word with `@` as an email, in lower case.
3. In the rest, find each match of `/\+?\(?\d[\d\s().-]*/g` with 7 digits or more. Take it out as a phone number, without spaces at the ends.
4. Join the other words with one space. This is the name.
5. If there is no name, the contact details belong to the guest before.

A match with more than 15 digits is two phone numbers, because no phone number is longer.

| Error                                              | Exact text                                |
| -------------------------------------------------- | ----------------------------------------- |
| Contact details, or no text, before the first name | `Start with a name.`                      |
| An email that is not valid                         | `Check the email "<email>".`              |
| Two emails for one guest                           | `Use one email for each guest.`           |
| Two phone numbers for one guest                    | `Use one phone number for each guest.`    |
| A phone number of more than 40 characters          | `Check the phone number "<phone>".`       |
| A name of more than 100 characters                 | `Use 100 characters or fewer for a name.` |
| More than 50 guests                                | `Use 50 guests or fewer in a party.`      |

A valid email has 254 characters or fewer and agrees with `/^[a-z0-9.!#$%&'*+/=?^_{|}~-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/`.

- [ ] **Step 1: Write the failing tests**

| Input                                                | Result                                              |
| ---------------------------------------------------- | --------------------------------------------------- |
| `John Smith john@x.com, Amanda Smith 07700 900123`   | John with the email, Amanda with the phone          |
| `John Smith, john@x.com, +44 (0)7700 900123, Amanda` | John with the two contact details, Amanda with none |
| `John Smith\tjohn@x.com`                             | One guest with the email                            |
| `John Smith<John@X.com>`                             | `John Smith` with `john@x.com`                      |
| `Amy amy19901225@x.com`                              | The email, and `phone: null`                        |
| `John & Amanda Smith`                                | One guest with that name                            |
| `Table 12`                                           | One guest with that name                            |
| ` Zoë   O'Neil ,,`                                   | One guest, `Zoë O'Neil`                             |
| `A\r\n\r\nB`                                         | Line 1 with A, and line 3 with B                    |
| `""` and `" \n "`                                    | `[]`                                                |

Add one test for each row of the error table. Include `,` for the first row, and `Jo 07700900123 07700900456` for two phone numbers.

`hasManyLines`: `"John\n"` and `"\r\nJohn\r\n"` give `false`. `"John\nAmy"` gives `true`.

- [ ] **Step 2: Run the tests and see them fail**

Run: `yarn workspace @dearest/app test src/guests/parseParties.test.ts`
Expected: FAIL, the module does not exist.

- [ ] **Step 3: Write `parseParties.ts`**, then run the same command. Expected: PASS.

- [ ] **Step 4: Commit**

```bash
yarn fmt
git add apps/app/src/guests docs/superpowers
git commit -m "feat(app): read parties of guests from typed lines"
```

This commit also holds the design and this plan.

---

### Task 3: The guest list page, with add and search (web)

**Files:**

- Create: `apps/app/src/api/parties.ts`, `apps/app/src/guests/guestList.ts`, `apps/app/src/guests/AddParties.tsx`, `apps/app/src/guests/PartyTable.tsx`, `apps/app/src/pages/GuestsPage.tsx`
- Modify: `apps/app/src/api/index.ts`, `apps/app/src/router.tsx`, `apps/app/src/onboarding/guideContent.ts`, `apps/app/src/components/WeddingLayout.tsx`, `apps/app/src/components/WeddingGuide.tsx`, `README.md`
- Test: `apps/app/src/api/parties.test.ts`, `apps/app/src/guests/guestList.test.ts`, `apps/app/src/onboarding/guideContent.test.ts`

**Interfaces:**

- Consumes: `parseLines`, `hasManyLines`, `MAX_PARTIES` (Task 2). `listParties`, `createParties`, `Party`, `Guest`, `NewParty` from the generated client (Task 1).
- Produces:
  - `api/parties.ts`: `partyKeys.list(tenantId)`, which is `["tenants", tenantId, "parties"]`, `addParties(tenantId, parties: NewParty[])`, `useParties(tenantId)`, `useAddParties(tenantId)`.
  - `guestList.ts`: `countText(parties: Party[]): string`, `searchParties(parties: Party[], query: string): Party[]`.
  - `guideContent.ts`: `stepPath(id: GuideStepId): "/w/$tenantId/website" | "/w/$tenantId/guests" | null`. It replaces `isStepReady`.
  - `PartyTable({ tenantId, parties }: { tenantId: string; parties: Party[] })`.

- [ ] **Step 1: Generate the client from the local API**

Start the API of Task 1 (`docker compose up --build` in the API repository). Then run `OPENAPI_URL=http://localhost:3000/openapi.json yarn api:generate` at the web root.
Expected: `grep -r listParties apps/app/src/api/generated` finds the function.

- [ ] **Step 2: Write the failing tests**

- `parties.test.ts`, in the style of `tenants.test.ts`: `add_sends_all_parties_in_one_request` checks the URL, `POST`, and the full JSON body.
- `guestList.test.ts`:
  - `countText` gives `"0 guests in 0 parties"`, `"1 guest in 1 party"` and `"3 guests in 2 parties"`.
  - `searchParties`: an empty or blank query gives all parties. `"aman"` finds John and Amanda's party, with the two guests. `"JOHN@X"` finds by email. `"07700900123"` and `"7700 900"` find `"07700 900123"`. `"zzz"` gives `[]`.
  - Compare phone digits only if the query has 3 digits or more and only phone characters. So `"Table 1"` does not search phones.
- `guideContent.test.ts`: `stepPath` gives the two paths for `website` and `guest_list`, and `null` for the others. Replace `guide_guest_list_holds_invitations_and_replies` with a test for the new description.

- [ ] **Step 3: Run `yarn test`.** Expected: FAIL in these three files.

- [ ] **Step 4: Write the API hooks, the helpers and the guide change**

- `useAddParties` invalidates `partyKeys.list(tenantId)` on success and returns that promise.
- New `guest_list` description: `Add your guests and group them into parties.`
- `WeddingLayout` and `WeddingGuide` link to `stepPath(step.id)`. A `null` path keeps the "Soon" badge. Correct the two comments that say Website is the only ready step.

- [ ] **Step 5: Write `AddParties({ tenantId })`**

One-line mode:

- A `TextInput` with the label `Add a party` and the placeholder `John Smith john@x.com, Amanda Smith` in a `<form>`. Enter submits it.
- Below it, show the guests of the line and their count, for example `2 guests: John Smith (john@x.com), Amanda Smith (07700 900123)`. Show an error only after Enter, and hide it on the next change.
- During a save the field is `readOnly`, not `disabled`, so it keeps the focus. A second Enter does nothing. After a success, the field is empty.

Many-line mode:

- On paste, put the text in the field at the selection. If `hasManyLines` of the result is true, call `preventDefault` and open this mode with the result.
- A `Textarea` with the label `Add many parties. One line is one party.`, then the preview, then `Add 31 parties` (`Add 1 party` for one) and `Cancel`.
- The preview has one row for each line: its number, then its guests or its error in red. Give it a maximum height and a scroll.
- The button is not active with 0 parties, with an error, or during a save. More than `MAX_PARTIES` shows `Add 500 parties or fewer at a time.`
- A success goes back to an empty one-line field with the focus. `Cancel` also goes back to an empty field.

In the two modes, a failed save keeps the text and shows `AppAlert` with the title `Could not add the parties` and `errorMessage(error)`. Each party goes to the API with `address: null`.

- [ ] **Step 6: Write `GuestsPage` and `PartyTable`, and add the route `/guests`**

- The page has the title `Guest list`, `countText` of all parties, `AddParties`, a search field, and the table. Follow `MembersPage` for the loader and the error, with the title `Could not load the guest list`.
- A row shows the guest names with commas, and the number of guests. Emails and phone numbers show under the names in small, dimmed text.
- With no parties, hide the search and show `No guests yet. Add your first party above.` With no search result, show `No guest matches your search.`

- [ ] **Step 7: Run all checks**

Run: `yarn fmt && yarn typecheck && yarn test && yarn build`
Expected: PASS.

- [ ] **Step 8: Check the page in the browser**

Run `yarn dev` with the local API. Use a test account and test names. Check: two parties with only the keyboard, a paste of three lines with one error and its correction, a copied row with a line break at its end, a reload, the search, and a phone width of 375 px. Stop the API, press Enter, and check that the text stays.

- [ ] **Step 9: Add `/w/$tenantId/guests` to the pages table in `README.md`, then commit**

```bash
git add apps/app README.md
git commit -m "feat(app): add parties to the guest list"
```

---

### Task 4: Edit and delete a party (web)

**Files:**

- Create: `apps/app/src/guests/partyForm.ts`, `apps/app/src/guests/EditPartyModal.tsx`
- Modify: `apps/app/src/api/parties.ts`, `apps/app/src/guests/PartyTable.tsx`
- Test: `apps/app/src/api/parties.test.ts`, `apps/app/src/guests/partyForm.test.ts`

**Interfaces:**

- Consumes: `updateParty`, `deleteParty`, `UpdatePartyBody` from the generated client. `partyKeys` and `PartyTable` (Task 3).
- Produces:
  - `saveParty(tenantId, partyId, body: UpdatePartyBody)`, `useSaveParty(tenantId)`, `useDeleteParty(tenantId)`. The two hooks invalidate the list on success.
  - `partyForm.ts`: `type PartyForm = { address: string; guests: { key: string; id: string | null; name: string; email: string; phone: string }[] }`, `toForm(party: Party): PartyForm`, `toBody(form: PartyForm): UpdatePartyBody`.

- [ ] **Step 1: Write the failing tests**

- `partyForm.test.ts`: `toForm` changes `null` to `""` and keeps each ID. `toBody` trims each text, changes a blank email, phone or address to `null`, keeps the guest order, removes `key`, and gives `id: null` for a new guest. An address keeps its line breaks.
- `parties.test.ts`: `save_sends_the_address_and_the_guests` checks the URL, `PUT` and the body. `delete_accepts_an_empty_response` checks `DELETE` with a 204 response.

- [ ] **Step 2: Run `yarn test`.** Expected: FAIL in these two files.

- [ ] **Step 3: Write the hooks and `partyForm.ts`.** Run `yarn test`. Expected: PASS.

- [ ] **Step 4: Write `EditPartyModal({ tenantId, party, onClose })` and the row actions**

- A Mantine `Modal` with the title `Edit party`. Each guest has `Name` (required, 100 characters), `Email` (`type="email"`, 254) and `Phone` (40). `Address` is a `Textarea` (500).
- `Add guest` adds an empty guest and puts the focus on its name. It is not active at 50 guests. `Remove` is not active when one guest is left.
- `Save` closes the window after a success. A failure keeps the window and the text, and shows `Could not save the party`.
- Set the form values one time, when the window opens. A new load of the list must not replace the text of the user.
- `Delete` in a row asks `Delete this party?` with `Yes, delete` and `No`, in the style of `InviteRow`. A failure shows `errorMessage` in the row.

- [ ] **Step 5: Run all checks**

Run: `yarn fmt && yarn typecheck && yarn test && yarn build`
Expected: PASS.

- [ ] **Step 6: Check in the browser**

Change a name, add a guest, remove a guest, set an address with two lines, and reload. Delete a party: check `No`, then `Yes, delete`. Check the window at a width of 375 px.

- [ ] **Step 7: Commit**

```bash
git add apps/app
git commit -m "feat(app): edit and delete a party"
```

---

## Release order

1. Merge and deploy the API. The web CI makes its client from the deployed spec, so it fails before this.
2. Run `yarn api:generate` without `OPENAPI_URL`, and run the web checks again.
3. Merge the web change.
