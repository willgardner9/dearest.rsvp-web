# Guest list: party names, tags and plus ones. Implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add party names, tags and plus ones to the guest list, with a split page and edits in the table rows.

**Architecture:** The API keeps one `guests` table. A plus one is a guest row that points to its host, and the API nests it under the host. The web parses typed lines, and each row edit sends the full party with the same `PUT` as today.

**Tech Stack:** Rust, axum, SeaORM 2, Postgres. React 19, Mantine 9, TanStack Query, Vite+ tests.

**Spec:** `dearest.rsvp-web/docs/superpowers/specs/2027-01-01-guest-list-parties-design.md`

## Global Constraints

- Two repositories: `../dearest.rsvp-api` (Tasks 1 to 3) and `dearest.rsvp-web` (Tasks 4 to 8). Make a branch `feat/guest-list-parties` from `origin/main` in each. The web branch exists.
- Limits: party name 100 characters, tag 40, 10 tags for a party or a guest, 50 guests in a party with plus ones, 500 parties in a request.
- A stored tag has small letters, no `#`, no comma and no space. There are no duplicates.
- A response to a guest never holds a tag, a party name, an email, a phone number or an address.
- A failed save does not lose the typed text.
- No work for old data or old clients.
- API checks: `cargo fmt --all --check`, `cargo clippy --workspace --all-targets -- -D warnings`, `cargo test --workspace` (start Postgres with `docker compose up -d db`).
- Web checks: `yarn test`, `yarn typecheck`, `yarn check`. Use `yarn`, not `pnpm` or `npm`.
- Before Task 5, make the web client from the local API: `OPENAPI_URL=http://localhost:3000/openapi.json yarn api:generate`.
- Deploy the API before you merge the web change. The web CI reads the deployed spec.
- Write comments and documents in ASD-STE100 Simplified Technical English.

## Review Focus

- A `#` in the middle of a word (`John#family`, `Flat#2`) stays in the name. The preview shows it, and no tag appears.
- A pasted spreadsheet row such as `The Smiths:<tab>John<tab>+2` gives a named party with three guests.
- Search text changes while a row is in edit. The party stays on the screen, and the typed text stays.
- A `PUT` moves a plus one ID to a different host, or sends it as a host. The API gives `400` and changes nothing.
- A remove of a host with named plus ones names them in the confirmation.

---

### Task 1: API data, create and list

**Files (in `dearest.rsvp-api`):**

- Create: `migration/src/m20270101_000002_add_party_names_and_plus_ones.rs`
- Modify: `migration/src/lib.rs`, `Cargo.toml`, `src/entities/parties.rs`, `src/entities/guests.rs`, `src/dto.rs`, `src/parties.rs`
- Modify: `src/identify.rs` (only what is necessary to compile)
- Test: `tests/parties.rs`

**Interfaces:**

- Produces (JSON):
  - `Party { id, name: string|null, tags: string[], address: string|null, invite_token, guests: Guest[] }`
  - `Guest { id, name: string, email, phone, tags: string[], plus_ones: PlusOne[] }`
  - `PlusOne { id, name: string|null, email, phone, tags: string[] }`
  - `NewParty { name, tags, address, guests: NewGuest[] }`, `NewGuest { name, email, phone, tags, plus_ones: NewPlusOne[] }`, `NewPlusOne { name, email, phone, tags }`
- All fields are required. Use `deserialize_with = "Option::deserialize"` and `#[schema(required = true)]` on each `Option`, as `src/parties.rs` does.

- [ ] **Step 1: Write the failing tests**

Change the helpers so that the old tests send the new fields:

```rust
fn guest(name: &str) -> Value {
    json!({ "name": name, "email": null, "phone": null, "tags": [], "plus_ones": [] })
}
fn plus_one(name: Option<&str>) -> Value {
    json!({ "name": name, "email": null, "phone": null, "tags": [] })
}
fn party(names: &[&str]) -> Value {
    let guests: Vec<Value> = names.iter().map(|name| guest(name)).collect();
    json!({ "name": null, "tags": [], "address": null, "guests": guests })
}
```

Add `"name": null, "tags": []` to each party body and `"tags": [], "plus_ones": []` to each guest body in the file. In `the_migration_gives_a_token_to_each_old_party`, change `Some(1)` to `Some(2)`.

New tests:

```rust
#[tokio::test]
async fn create_saves_names_tags_and_plus_ones() {
    // POST one party: name " The Smiths ", tags ["Family", "family"].
    // Hosts: John with plus_ones [plus_one(None), plus_one(Some("Tom"))], then Amanda.
    // Assert 201, then assert on list():
    //   [0]["name"] == "The Smiths", [0]["tags"] == ["family"]
    //   guests.len() == 2, guests[0]["plus_ones"][0]["name"] == null,
    //   guests[0]["plus_ones"][1]["name"] == "Tom", guests[1]["plus_ones"] == []
    //   list body == create body
}

#[tokio::test]
async fn create_rejects_bad_tags_names_and_counts() {
    // Each case gives `assert_invalid`, and the list stays empty:
    //   tags [""], ["a b"], ["a,b"], ["#a"], ["a" * 41], 11 different tags
    //   party name "a" * 101
    //   a host with name null
    //   one host with 50 plus ones (51 guests)
    //   no "plus_ones" field, no "tags" field
}
```

- [ ] **Step 2: Run the tests**

Run: `cargo test --test parties`
Expected: FAIL (`400 invalid_input` is not the expected `201`, or the new fields are absent).

- [ ] **Step 3: Write the migration**

```sql
ALTER TABLE parties ADD COLUMN name text, ADD COLUMN tags text[] NOT NULL DEFAULT '{}';
ALTER TABLE guests
    ADD COLUMN tags text[] NOT NULL DEFAULT '{}',
    ADD COLUMN plus_one_of_guest_id uuid REFERENCES guests (id) ON DELETE CASCADE,
    ALTER COLUMN name DROP NOT NULL,
    ADD CONSTRAINT guests_name_check CHECK (name IS NOT NULL OR plus_one_of_guest_id IS NOT NULL);
CREATE INDEX guests_plus_one_of_guest_id_idx ON guests (plus_one_of_guest_id);
```

`down` deletes the guests without a name, then removes the index, the constraint and the columns, and sets `name` to `NOT NULL`.

- [ ] **Step 4: Change the entities, DTOs and handlers**

- Add the `postgres-array` feature to `sea-orm` in `Cargo.toml`. Entity tags are `Vec<String>`. `guests::Model::name` is `Option<String>`.
- In `src/parties.rs`, add `fn check_tags(tags: Vec<String>) -> AppResult<Vec<String>>`. It trims, changes to small letters, removes duplicates and rejects the values in the test.
- `check_guest_count` counts hosts and plus ones. A party without a host is invalid.
- `position` counts through the party: a host, then its plus ones, then the next host. Push the host row before its plus one rows.
- `load_parties` nests each row with `plus_one_of_guest_id` under its host.
- Correct the comment on `GUESTS_PER_INSERT`: a guest has 8 values.
- In `identify.rs`, skip a guest without a name. Task 3 changes this file fully.
- Change `update_party` only as much as the compiler needs. Task 2 completes it.

- [ ] **Step 5: Run the tests**

Run: `cargo test --test parties -- create list migration`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "feat: store party names, tags and plus ones"
```

### Task 2: API update of a party

**Files:**

- Modify: `src/parties.rs`
- Test: `tests/parties.rs`

**Interfaces:**

- Produces (JSON): `UpdatePartyBody { name, tags, address, guests: GuestInput[] }`, `GuestInput { id: uuid|null, name, email, phone, tags, plus_ones: PlusOneInput[] }`, `PlusOneInput { id: uuid|null, name, email, phone, tags }`

- [ ] **Step 1: Write the failing tests**

```rust
#[tokio::test]
async fn update_keeps_the_ids_of_plus_ones() {
    // Make John (+ one TBC) and Amanda. PUT with the same IDs, name the TBC "Tom",
    // add a second plus one with id null, set the party name "The Smiths".
    // Assert: Tom keeps the old ID, plus_ones.len() == 2, list body == response body.
}

#[tokio::test]
async fn update_without_a_host_removes_its_plus_ones() {
    // Make John (+2) and Amanda. PUT with Amanda only.
    // Assert: 200, count(&app, "guests") == 1.
}

#[tokio::test]
async fn update_rejects_a_plus_one_in_a_wrong_place() {
    // Make John (+1) and Amanda. Each case gives `assert_invalid`, and the list stays the same:
    //   the plus one ID under Amanda
    //   the plus one ID as a host
    //   the ID of Amanda as a plus one of John
    //   the plus one ID two times under John
    //   the plus one ID under a new host (id null)
}
```

- [ ] **Step 2: Run the tests**

Run: `cargo test --test parties update`
Expected: FAIL

- [ ] **Step 3: Complete `update_party`**

Read the old rows into `HashMap<Uuid, Option<Uuid>>` (guest ID to host ID). A host input with an ID must match an entry with no host. A plus one input with an ID must match an entry with the ID of that host. Remove each matched entry. Delete the entries that stay, before the updates and inserts. Insert new hosts before new plus ones.

- [ ] **Step 4: Run the tests**

Run: `cargo test --test parties`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: save party names, tags and plus ones"
```

### Task 3: API internal port and README

**Files:**

- Modify: `src/identify.rs`, `README.md`
- Test: `tests/internal.rs`

**Interfaces:**

- Produces (internal JSON): `{ id, guests: [{ id, name, plus_ones: [{ id, name: string|null }] }] }`

- [ ] **Step 1: Write the failing tests**

`add_party` sends `"name": "Secret label", "tags": ["secret"]`, and one TBC plus one on the first guest. `guest_view` adds the plus ones with `id` and `name` only. The old assertions then prove that no tag or party name goes out. Add:

```rust
#[tokio::test]
async fn lookup_matches_a_named_plus_one_but_not_a_tbc_one() {
    // A host with plus ones [Some("Tom Lee"), None].
    // "Tom Lee" gives the party. "TBC" and "" give [].
}
```

- [ ] **Step 2: Run the tests**

Run: `cargo test --test internal`
Expected: FAIL

- [ ] **Step 3: Nest `plus_ones` in `identify.rs`**

- [ ] **Step 4: Change `README.md`**

- API table: the party routes name `name`, `tags` and `plus_ones`. A guest with plus ones takes them with it.
- Internal port table: the response includes `plus_ones`.
- Migration table: add `m20270101_000002_add_party_names_and_plus_ones`.
- "Roll back the API": change the migration name to the new one. The warning says that `down` deletes party names, tags, TBC guests and all links to hosts.

- [ ] **Step 5: Run all checks**

Run: `cargo fmt --all --check && cargo clippy --workspace --all-targets -- -D warnings && cargo test --workspace`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "feat: give plus ones to a guest on the internal port"
```

### Task 4: Web parser

**Files (in `dearest.rsvp-web/apps/app/src/guests`):**

- Modify: `parseParties.ts`
- Test: `parseParties.test.ts`, `preview.test.ts`

**Interfaces:**

- Produces:

```ts
export type ParsedPlusOne = {
  name: null;
  email: string | null;
  phone: string | null;
  tags: string[];
};
export type ParsedGuest = {
  name: string;
  email: string | null;
  phone: string | null;
  tags: string[];
  plus_ones: ParsedPlusOne[];
};
export type ParsedLine = {
  line: number;
  name: string | null;
  tags: string[];
  guests: ParsedGuest[];
  error: string | null;
};
```

- [ ] **Step 1: Write the failing tests**

The test helper `guest()` gets `tags: []` and `plus_ones: []`.

| Test                                     | Input                             | Expected                                                    |
| ---------------------------------------- | --------------------------------- | ----------------------------------------------------------- |
| `a_party_part_gives_name_and_tags`       | `The Smiths #Family: John #vegan` | name `The Smiths`, tags `["family"]`, John with `["vegan"]` |
| `a_party_part_can_hold_only_tags`        | `#family: John`                   | name `null`, tags `["family"]`                              |
| `a_number_adds_plus_ones`                | `John, +1, Amanda, +2 #child`     | John 1 plus one, Amanda 2, each with `["child"]`            |
| `plus_parts_add_up`                      | `John, +1, +1`                    | 2 plus ones                                                 |
| `details_after_plus_one_belong_to_it`    | `John, +1, a@x.com`               | email on the plus one                                       |
| `a_phone_with_plus_one_code_is_a_phone`  | `John, +1 415 555 0100`           | John has the phone, no plus one                             |
| `a_hash_in_a_word_stays_in_the_name`     | `John#family`                     | name `John#family`, tags `[]`                               |
| `a_spreadsheet_row_keeps_the_party_name` | `The Smiths:\tJohn\t+2`           | name `The Smiths`, 2 plus ones                              |
| `duplicate_tags_go_away`                 | `John #a #A`                      | `["a"]`                                                     |

Errors (`it.each`):

| Input                                   | Message                                         |
| --------------------------------------- | ----------------------------------------------- |
| `+1, John`                              | `Put +1 after a name.`                          |
| `John +2`                               | `Put a comma before +2.`                        |
| `John, +0`                              | `Use +1 or more.`                               |
| `John, +2, a@x.com`                     | `Add contact details after +1 only.`            |
| `The Smiths:`                           | `Start with a name.`                            |
| `John #`                                | `Check the tag "#".`                            |
| `John #a#b`                             | `Check the tag "#a#b".`                         |
| `John #` + 41 × `a`                     | `Use 40 characters or fewer for a tag.`         |
| `John #a #b #c #d #e #f #g #h #i #j #k` | `Use 10 tags or fewer.`                         |
| 101 × `a` + `: John`                    | `Use 100 characters or fewer for a party name.` |
| `John, +50`                             | `Use 50 guests or fewer in a party.`            |

- [ ] **Step 2: Run the tests**

Run: `yarn workspace @dearest/app test parseParties`
Expected: FAIL

- [ ] **Step 3: Implement**

Split at the first `:`. In each part, remove the `#` words first, then test for `^\+(\d+)$`, then read email, phone and name as today. Do not make a large array before the 50 check (`John, +999999999`).

- [ ] **Step 4: Run the tests**

Run: `yarn workspace @dearest/app test parseParties preview`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/app/src/guests && git commit -m "feat(app): read party names, tags and plus ones from a line"
```

### Task 5: Web list logic and request bodies

**Files (`apps/app/src`):**

- Modify: `guests/guestList.ts`, `guests/partyForm.ts`, `api/index.ts` (export `PlusOne`, `PlusOneInput`, `NewGuest`, `NewPlusOne`)
- Test: `guests/guestList.test.ts`, `guests/partyForm.test.ts`, `api/parties.test.ts`

**Interfaces:**

- Produces, in `guestList.ts`:
  - `guestsIn(party: Party): number` (hosts and plus ones)
  - `partyTitle(party: Party): string` (the name, else host names joined with `, `, then ` +N` for N plus ones)
  - `isFlat(party: Party): boolean`
  - `countText`, `searchParties` keep their signatures
- Produces, in `partyForm.ts` (all pure; each `with…` function returns a new body):

```ts
export type GuestFields = { name: string; email: string; phone: string; tags: string[] };
export type PartyFields = { name: string; tags: string[]; address: string };
export function cleanTags(tags: string[]): string[];
export function toBody(party: Party): UpdatePartyBody;
export function withParty(body: UpdatePartyBody, fields: PartyFields): UpdatePartyBody;
export function withGuest(body: UpdatePartyBody, id: string, fields: GuestFields): UpdatePartyBody; // host or plus one
export function withNewGuest(body: UpdatePartyBody, fields: GuestFields): UpdatePartyBody;
export function withNewPlusOne(body: UpdatePartyBody, hostId: string): UpdatePartyBody; // TBC
export function without(body: UpdatePartyBody, id: string): UpdatePartyBody; // a host takes its plus ones
```

- [ ] **Step 1: Make the client from the local API, then write the failing tests**

Start the API (`just up`). Run `OPENAPI_URL=http://localhost:3000/openapi.json yarn api:generate`.

Fixture: party `The Smiths`, tags `["family"]`, John (one TBC plus one) and Amanda (tags `["vegan"]`). Assert:

- `guestsIn` is 3. `countText([smiths])` is `3 guests in 1 party`.
- `partyTitle` is `The Smiths`. Without a name it is `John Smith, Amanda Smith +1`.
- `isFlat` is true only for one host, no plus one and no name.
- `searchParties`: `smiths`, `vegan`, `#vegan` and `#fam` find the party. `#john` finds nothing. The name of a named plus one finds it.
- `cleanTags(["#Vegan", "vegan", " a b "])` is `["vegan", "a", "b"]`.
- `toBody` keeps each ID, including plus ones.
- `withGuest` on a plus one with name `" "` gives `name: null`.
- `withNewPlusOne` appends `{ id: null, name: null, email: null, phone: null, tags: [] }`.
- `without(body, johnId)` leaves Amanda only. `without(body, plusOneId)` leaves John with `plus_ones: []`.
- Change the bodies in `api/parties.test.ts` to the new shape.

- [ ] **Step 2: Run the tests**

Run: `yarn workspace @dearest/app test guestList partyForm api/parties`
Expected: FAIL

- [ ] **Step 3: Implement the functions.** Delete `toForm` and `PartyForm`.

- [ ] **Step 4: Run the tests**

Run: the same command.
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/app/src && git commit -m "feat(app): count, search and change parties with plus ones"
```

### Task 6: Web split page and preview

**Files (`apps/app/src`):**

- Modify: `pages/GuestsPage.tsx`, `guests/AddParties.tsx`
- Create: `guests/addPanel.ts`
- Test: `guests/addPanel.test.ts`

**Interfaces:**

- Consumes: `ParsedLine` (Task 4).
- Produces: `readHidden(): boolean`, `saveHidden(hidden: boolean): void`. Key `guests.addHidden`. Each catches storage errors, as `routing.ts` does.

- [ ] **Step 1: Write the failing test**

`readHidden` is false with no value. It is true after `saveHidden(true)`. Both survive a `localStorage` that throws (stub it as `routing.test.ts` does).

- [ ] **Step 2: Run it.** `yarn workspace @dearest/app test addPanel`. Expected: FAIL

- [ ] **Step 3: Implement `addPanel.ts` and the layout**

- Remove `maw={960}`. From the `md` breakpoint, the add part is 400 px on the left, and the list takes the rest. Below it, the add part is first and the list is below.
- A "Hide" button in the add part. An "Add guests" button shows when it is hidden. Hide with CSS and keep `AddParties` mounted, so the typed text stays.
- The part always shows while the list is empty.
- The preview is below the text box. Each party shows its name and tags, each guest its tags, and each plus one a `TBC +1` chip.
- Add two examples: `The Smiths #family: John Smith, Amanda Smith` ("Party name and tag") and `Priya Patel, +1` ("With a plus one").
- Send `{ name, tags, address: null, guests }` for each line.

- [ ] **Step 4: Run** `yarn workspace @dearest/app test && yarn typecheck`. Tests pass. The type check can fail only in `PartyTable.tsx` and `EditPartyModal.tsx`, which Task 7 replaces.

- [ ] **Step 5: Commit**

```bash
git add apps/app/src && git commit -m "feat(app): split the guest page and preview names, tags and plus ones"
```

### Task 7: Web table with row edits

**Files (`apps/app/src`):**

- Modify: `guests/PartyTable.tsx`, `pages/GuestsPage.tsx`
- Create: `guests/PartyRows.tsx` (the rows of one party), `guests/RowForms.tsx` (the fields of a row in edit)
- Delete: `guests/EditPartyModal.tsx`
- Modify: `guests/guestList.ts`
- Test: `guests/guestList.test.ts`

**Interfaces:**

- Consumes: Task 5 functions, `useSaveParty`, `useDeleteParty`.
- Produces: `shownParties(all: Party[], query: string, editingPartyId: string | null): Party[]`. It gives the search result, plus the party in edit, in list order.
- Produces: `removeQuestion(party: Party, guestId: string): string`, for a host or a plus one.

- [ ] **Step 1: Write the failing test**

`shownParties(all, "zzz", "2")` is `[priya]`. `shownParties(all, "aman", "2")` is `[smiths, priya]`. With `null` it equals `searchParties`.

`removeQuestion` for John with the plus ones Tom and one TBC is `Remove John Smith, Tom and 1 TBC guest?`.
For Amanda it is `Remove Amanda Smith?`. For the TBC plus one it is `Remove the TBC guest?`.

- [ ] **Step 2: Run it.** `yarn workspace @dearest/app test guestList`. Expected: FAIL

- [ ] **Step 3: Implement `shownParties` and the table**

- `PartyTable` holds the closed parties and the one row in edit. All parties are open at the start. The party in edit cannot close.
- Rows and actions: as the "Edits" table of the spec. A plus one has an indent and a `+1` badge, and shows `TBC` without a name.
- The flat row edits the guest fields and the party fields, and saves with `withParty(withGuest(…))`.
- Tags use Mantine `TagsInput`, with the tags of all parties as suggestions, and `cleanTags` on change. Address is a `Textarea`.
- "Add guest" opens an empty guest row. "Add plus one" saves at once, with a TBC row.
- While a save runs, disable the other actions. A failed save keeps the row, the text and an `AppAlert`.
- Remove and delete ask in the row. The question comes from `removeQuestion`.
- The last host has no "Remove". Delete the party.
- A row edit is a `<form>`, so Enter saves. Escape cancels.

- [ ] **Step 4: Run all web checks**

Run: `yarn test && yarn typecheck && yarn check`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add -A apps/app/src && git commit -m "feat(app): edit parties and guests in the table"
```

### Task 8: Manual check and web documents

**Files:**

- Modify: `README.md` (only if it describes the guest page)

- [ ] **Step 1: Check in the local stack** (`just fresh` asks first; `just up` keeps the data)

1. Paste the three example lines of the spec. The preview and the count are correct (5 guests in 3 parties).
2. Edit a party, a guest, a TBC guest and a flat row.
3. Add a plus one, then remove its host. The question names the plus one.
4. Change the search while a row is in edit. The text stays.
5. Hide the add part, load the page again, and show it. Type, hide, show: the text stays.
6. Make the window narrow. The parts stack, and the table stays usable.
7. Stop the API and save a row. The text stays.

- [ ] **Step 2: Correct the guest list text in `README.md`, if there is some. Run `yarn fmt:check`.**

- [ ] **Step 3: Commit** any change.
