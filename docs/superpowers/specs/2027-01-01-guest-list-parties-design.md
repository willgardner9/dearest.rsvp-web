# Guest list: party names, tags and plus ones

Date: 2027-01-01
Status: approved
Repositories: `dearest.rsvp-api` (data and endpoints), `dearest.rsvp-web` (the page)
Changes: [the guest list design](2026-12-29-guest-list-design.md) and
[the live preview design](2026-12-31-guest-list-preview-design.md)

## Intent

The product owner builds the guest list of their own wedding. They must be able to put
parties into the app fast, then examine and correct them. Some invitations are for one
person. Some guests can bring one or more
people whose names are not known, for example children.

## Goals

- Give a party an optional name.
- Give tags to a party and to a guest.
- Add plus ones as guests whose names are not known yet (TBC).
- Show the list as a table that groups the guests of a party, with edits for each guest.
- Add guests on the left and examine the list on the right. The user can hide the left part.

## Non-goals

- No RSVP. The RSVP design will let a guest name a plus one or decline it.
- No filter control for tags. The search finds a tag.
- No page to rename or delete a tag for all guests.
- No CSV upload.
- No work for old data or old clients. The product is not launched.

## Anti-goals

- The page must not save a list that the user did not see in the preview.
- A failed save must not lose the typed text.
- A response to a guest must never hold a tag or a party name.

## Approaches

The product owner picked the add format.

| Approach    | Trade-off                                                            | Result     |
| ----------- | -------------------------------------------------------------------- | ---------- |
| A. One line | Keeps paste and the live preview. Old lines still work. A few marks. | **Picked** |
| B. Blocks   | Easier to read. A solo guest looks like a party name. Paste breaks.  | Rejected   |
| C. Form     | Nothing to learn. Many clicks, and no paste.                         | Rejected   |

For the plus one, the product owner picked a real guest that is linked to a host guest:

| Approach                      | Trade-off                                                | Result     |
| ----------------------------- | -------------------------------------------------------- | ---------- |
| A guest with a link to a host | Has its own details. It cannot stay after its host goes. | **Picked** |
| A guest that belongs to party | No link to keep. A plus one stays after the host goes.   | Rejected   |
| A mark on the host guest      | Smaller change. The plus one is not a guest until RSVP.  | Rejected   |

## Rules of a line

One line is one party. The app ignores empty lines.

```text
The Smiths #family: John Smith, Amanda Smith #uni
Priya Patel, +1 #work
Sam Lee sam@example.com 07700 900123
```

1. Text before the first `:` is the party part. It holds the party name and the party tags.
2. A comma or a tab separates the parts of the remaining text.
3. A word that starts with `#` is a tag. In a part, it is a tag of the guest of that part.
4. A part that is only `+` and a number adds that many plus ones to the guest before it.
   `+1` adds one, and `+3` adds three. Each has the name TBC.
5. The rules for email, phone and name do not change.

These are the new errors:

| Line             | Error                                       |
| ---------------- | ------------------------------------------- |
| `+1, John Smith` | `+1` is before the first name.              |
| `John Smith +1`  | There is no comma before `+1`.              |
| `John Smith, +0` | The number is zero.                         |
| `+3, a@x.com`    | Contact details follow `+2` or more.        |
| `A, B, x: C`     | There is a comma or a tab before the colon. |
| `The Smiths:`    | There is no guest.                          |

- A phone number such as `+1 415 555 0100` is not a plus one, because the part holds more text.
- A party part can hold only tags, for example `#family: John Smith`.
- A tag in a `+` part belongs to each plus one of that part.
- Contact details after `+1` belong to the plus one, as for each guest.
- Each guest of a party can have more than one plus one. `+1, +1` is the same as `+2`.
- The app changes a tag to small letters and removes duplicates.

## Data

| Table     | New column             | Type                              |
| --------- | ---------------------- | --------------------------------- |
| `parties` | `name`                 | text, null                        |
| `parties` | `tags`                 | text array, not null, empty       |
| `guests`  | `tags`                 | text array, not null, empty       |
| `guests`  | `plus_one_of_guest_id` | uuid, null, refers to `guests.id` |
| `guests`  | `name`                 | changes to null for a TBC guest   |

- A plus one is a guest row with `plus_one_of_guest_id`. The value is the ID of its host.
- A deleted host deletes its plus one. A host can have more than one plus one.
- A host is in the same party. A plus one cannot be a host.
- Only a plus one can have no name. It keeps its link after it gets a name.
- A party has one host or more. Thus a party of plus ones only cannot exist.

Limits: party name 100 characters, tag 40 characters, and 10 tags for a party or a guest.
A stored tag has no `#`, no comma and no space.

## API

The routes do not change. `GET`, `POST` and `PUT` for parties get `name` and `tags` on a
party, and `tags` and `plus_ones` on a guest. All new fields are required in a request body.

`plus_ones` is a list inside its host, in requests and in responses. It is empty if the
host has none. A request
cannot send a plus one without a host.

```json
{
  "id": "…",
  "name": "Amanda Smith",
  "email": null,
  "phone": null,
  "tags": [],
  "plus_ones": [{ "id": "…", "name": null, "email": null, "phone": null, "tags": [] }]
}
```

- A `POST` body has no IDs.
- In a `PUT`, the ID of a plus one must be a plus one of that host. A null ID is a new one.
- The limit of 50 guests in a party includes each plus one.

The internal port also gives `plus_ones` in each guest, with its `id` and `name` only. The
name of a TBC guest is null. A name search never matches a TBC guest.

An edit of one guest uses the `PUT` of the full party. The last save wins, as before.

## The page

```text
+-- Add guests ------- [Hide] -+-- Guest list ------ 5 guests in 3 parties --+
| [ text box                 ] | [ Search                                  ] |
| [                          ] | v The Smiths (2)    #family    Edit  Delete |
|                              |     John Smith                 Edit  Remove |
| Preview                      |     Amanda Smith    #uni     Edit  Remove |
| ...                          | v Priya Patel (2)   #work      Edit  Delete |
|                              |     Priya Patel                Edit  Remove |
| [ Add 3 parties ]            |       +1: TBC                  Edit  Remove |
|                              |   Sam Lee           email      Edit  Delete |
+------------------------------+---------------------------------------------+
```

### Layout

- The page uses the full width. The left part is about 400 px wide.
- "Hide" removes the left part, and the table gets the full width. An "Add guests" button
  shows it again. The typed text stays.
- The browser remembers if the left part is hidden. An empty list always shows it.
- On a small screen, the table is below the add part.
- In the left part, the preview is below the text box. It shows the party name, the tags
  and each TBC guest.

### Table

- A party has a header row and one row for each guest.
- A plus one is below its host, with an indent and a `+1` mark. Without a name, it shows `TBC`.
- The header shows the party name. Without a name, it shows the names of the guests.
- A click on the arrow closes or opens a party. All parties are open at the start.
- The guest count includes each plus one.
- A party is one flat row if it has one guest, no plus one and no party name.
- A flat row shows the party tags and the guest tags together. Its edit has a field for each.

### Edits

The edits occur in the row. The edit window goes away.

| Row      | Edit                                     | Other actions                   |
| -------- | ---------------------------------------- | ------------------------------- |
| Header   | Party name, party tags, address          | Add guest, delete party         |
| Guest    | Name, email, phone, tags                 | Add plus one, remove guest      |
| Plus one | Name, email, phone, tags                 | Remove plus one                 |
| Flat     | All fields of the guest and of the party | Add guest, add plus one, delete |

- Only one row is in edit at a time.
- A failed save keeps the row in edit, with the typed text and the error.
- Delete and remove ask for a confirmation in the row.
- When a guest with plus ones goes, the confirmation also gives the plus ones.
- A party keeps at least one host. To remove the last one, delete the party.
- The name of a plus one can stay empty. The name of each other guest cannot.

### Search

The search looks at party names, tags, guest names, emails and phone numbers. It shows
full parties. A query that starts with `#` looks at tags only.

## Tests

- Parser: a unit test for each new rule and each new error.
- Search, counts and the request bodies: unit tests.
- API: integration tests for the new fields, the limits, and the internal port without
  tags and party names, and a delete of a host with plus ones.
- Page: a manual check in the local stack for add, each edit, hide, and a narrow screen.

## Delivery

1. Merge the guest identification work of the API first.
2. API: one migration, the new fields and the README. Deploy it, because the web client
   comes from the deployed API spec.
3. Web: the parser, the page and the README.

## Left to the builder

- Spacing, colors, and the text of the messages.
- The control for tags in a row edit.

## Changes after the first use

- The examples stay below the input at all times. One example has a tag on a party and a tag on a guest.
- The preview shows above the table. A dashed border and a `Not saved` label show that it is not in the list.
- The table columns have fixed widths.
- A click on the tags of a row changes them in the cell. `Enter` or a click outside the field saves. `Escape` cancels.
- The tags cell of a flat row shows the party tags and the guest tags. A save puts the list on the guest.
- The input shows colours for the party name, tags, plus ones and contact details. A line with an error has a red line below it.
- A row in edit keeps its height. Each field is in the column of its value.
- The row actions are icon buttons. The question before a delete or a remove shows above the row.
- The `Hide` button is an icon beside the `Add guests` title. The `Add guests` button shares the line of the search.

## Changes after the UI review

These changes replace the earlier rules for the examples and the preview.

- One line with colours and a key replaces the list of examples. `More examples` shows more.
- The preview shows the new parties as faded table rows. The save button is in the preview.
- Each plus one shows below its host in the preview.
- A tag has one colour in the input, the preview and the table.
- An empty list keeps the two columns, without the guest count.
- The part that adds guests stays after a save.
- Each row has one actions menu. It replaces the row of icon buttons. A row in edit keeps `Save` and `Cancel`.
- A row shows a hover colour. A click on the row starts its edit. The tags, the arrow and the menu keep their own actions.
- The search is the same box as on the guests of an event. The user can type text or pick one tag. A tag shows the full parties that have it.
