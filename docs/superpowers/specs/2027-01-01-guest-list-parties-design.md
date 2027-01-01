# Guest list: party names, tags and plus ones

Date: 2027-01-01
Status: waiting for approval
Repositories: `dearest.rsvp-api` (data and endpoints), `dearest.rsvp-web` (the page)
Changes: [the guest list design](2026-12-29-guest-list-design.md) and
[the live preview design](2026-12-31-guest-list-preview-design.md)

## Intent

The product owner builds the guest list of their own wedding. They must be able to put
parties into the app fast, then examine and correct them. Some invitations are for one
person. Some guests can bring a person whose name is not known.

## Goals

- Give a party an optional name.
- Give tags to a party and to a guest.
- Add a plus one as a guest whose name is not known yet (TBC).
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

For the plus one, the product owner picked a real guest:

| Approach                 | Trade-off                                                      | Result     |
| ------------------------ | -------------------------------------------------------------- | ---------- |
| A guest with no name yet | Has its own contact details and tags. Readers must accept TBC. | **Picked** |
| A mark on the host guest | Smaller change. The plus one is not a guest until RSVP.        | Rejected   |

## Rules of a line

One line is one party. The app ignores empty lines.

```text
The Smiths #family: John Smith, Amanda Smith #vegan
Priya Patel, +1 #work
Sam Lee sam@example.com 07700 900123
```

1. Text before the first `:` is the party part. It holds the party name and the party tags.
2. A comma or a tab separates the parts of the remaining text.
3. A word that starts with `#` is a tag. In a part, it is a tag of the guest of that part.
4. A part that is only `+1` is one more guest of the party, with the name TBC.
5. The rules for email, phone and name do not change.

These are the new errors:

| Line             | Error                                       |
| ---------------- | ------------------------------------------- |
| `+1, John Smith` | `+1` is before the first name.              |
| `John Smith +1`  | There is no comma before `+1`.              |
| `John Smith, +2` | A part is `+` and a number that is not `1`. |
| `The Smiths:`    | There is no guest.                          |

- A phone number such as `+1 415 555 0100` is not a plus one, because the part holds more text.
- A party part can hold only tags, for example `#family: John Smith`.
- A tag in a `+1` part belongs to the plus one.
- Contact details after `+1` belong to the plus one, as for each guest.
- A line can have more than one `+1`.
- The app changes a tag to small letters and removes duplicates.

## Data

| Table     | New column | Type                             |
| --------- | ---------- | -------------------------------- |
| `parties` | `name`     | text, null                       |
| `parties` | `tags`     | text array, not null, empty      |
| `guests`  | `tags`     | text array, not null, empty      |
| `guests`  | `plus_one` | boolean, not null, default false |
| `guests`  | `name`     | changes to null for a TBC guest  |

- A plus one is a guest with `plus_one` true. It keeps this mark after it gets a name.
- Only a plus one can have no name. A party has one guest with a name or more.
- A plus one has no link to one host guest. It belongs to the party.

Limits: party name 100 characters, tag 40 characters, and 10 tags for a party or a guest.
A stored tag has no `#`, no comma and no space.

## API

The routes do not change. `GET`, `POST` and `PUT` for parties get the new fields:
`name` and `tags` on a party, and `tags` and `plus_one` on a guest. All new fields are
required in a request body. `name` of a guest can be null.

The internal port still gives only IDs and names. The name of a TBC guest is null. A name
search never matches a TBC guest.

An edit of one guest uses the `PUT` of the full party. The last save wins, as before.

## The page

```text
+-- Add guests ------- [Hide] -+-- Guest list ------ 5 guests in 3 parties --+
| [ text box                 ] | [ Search                                  ] |
| [                          ] | v The Smiths (2)    #family    Edit  Delete |
|                              |     John Smith                 Edit  Remove |
| Preview                      |     Amanda Smith    #vegan     Edit  Remove |
| ...                          | v Priya Patel (2)   #work      Edit  Delete |
|                              |     Priya Patel                Edit  Remove |
| [ Add 3 parties ]            |     TBC  (+1)                  Edit  Remove |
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
- A plus one shows a `+1` mark. Without a name, it shows `TBC`.
- The header shows the party name. Without a name, it shows the names of the guests.
- A click on the arrow closes or opens a party. All parties are open at the start.
- The guest count includes each plus one.
- A party is one flat row if it has one guest and no party name.
- A flat row shows the party tags and the guest tags together. Its edit has a field for each.

### Edits

The edits occur in the row. The edit window goes away.

| Row    | Edit                                     | Other actions                   |
| ------ | ---------------------------------------- | ------------------------------- |
| Header | Party name, party tags, address          | Add guest, add plus one, delete |
| Guest  | Name, email, phone, tags                 | Remove guest                    |
| Flat   | All fields of the guest and of the party | Add guest, add plus one, delete |

- Only one row is in edit at a time.
- A failed save keeps the row in edit, with the typed text and the error.
- Delete and remove ask for a confirmation in the row.
- A party keeps at least one guest with a name. To remove the last one, delete the party.
- The name of a plus one can stay empty. The name of each other guest cannot.

### Search

The search looks at party names, tags, guest names, emails and phone numbers. It shows
full parties. A query that starts with `#` looks at tags only.

## Tests

- Parser: a unit test for each new rule and each new error.
- Search, counts and the request bodies: unit tests.
- API: integration tests for the new fields, the limits, and the internal port without
  tags and party names.
- Page: a manual check in the local stack for add, each edit, hide, and a narrow screen.

## Delivery

1. Merge the guest identification work of the API first.
2. API: one migration, the new fields and the README. Deploy it, because the web client
   comes from the deployed API spec.
3. Web: the parser, the page and the README.

## Left to the builder

- Spacing, colors, and the text of the messages.
- The control for tags in a row edit.
