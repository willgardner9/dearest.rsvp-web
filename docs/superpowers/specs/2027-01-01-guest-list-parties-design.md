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
- Record that a guest can bring a plus one without a name.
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

For the plus one:

| Approach                   | Trade-off                                             | Result     |
| -------------------------- | ----------------------------------------------------- | ---------- |
| A mark on the host guest   | Smallest change. The RSVP design adds the name later. | **Picked** |
| A guest row without a name | Each reader of a name must then accept no name.       | Rejected   |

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
4. A part that is only `+1` gives the guest before it a plus one.
5. The rules for email, phone and name do not change.

These are the new errors:

| Line                 | Error                                       |
| -------------------- | ------------------------------------------- |
| `+1, John Smith`     | `+1` is before the first name.              |
| `John Smith +1`      | There is no comma before `+1`.              |
| `John Smith, +1, +1` | A guest has two plus ones.                  |
| `John Smith, +2`     | A part is `+` and a number that is not `1`. |
| `The Smiths:`        | There is no guest.                          |

- A phone number such as `+1 415 555 0100` is not a plus one, because the part holds more text.
- A party part can hold only tags, for example `#family: John Smith`.
- A tag after `+1` belongs to the guest before it.
- The app changes a tag to small letters and removes duplicates.

## Data

| Table     | New column | Type                             |
| --------- | ---------- | -------------------------------- |
| `parties` | `name`     | text, null                       |
| `parties` | `tags`     | text array, not null, empty      |
| `guests`  | `tags`     | text array, not null, empty      |
| `guests`  | `plus_one` | boolean, not null, default false |

Limits: party name 100 characters, tag 40 characters, and 10 tags for a party or a guest.
A stored tag has no `#`, no comma and no space.

## API

The routes do not change. `GET`, `POST` and `PUT` for parties get the new fields:
`name` and `tags` on a party, and `tags` and `plus_one` on a guest. All new fields are
required in a request body.

The internal port does not change. It gives only IDs and names.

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
| [ Add 3 parties ]            |     Plus one                         Remove |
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
  and each plus one.

### Table

- A party has a header row and one row for each guest. A plus one has its own row.
- The header shows the party name. Without a name, it shows the names of the guests.
- A click on the arrow closes or opens a party. All parties are open at the start.
- The guest count includes each plus one.
- A party is one flat row if it has one guest, no plus one and no name.
- A flat row shows the party tags and the guest tags together. Its edit has a field for each.

### Edits

The edits occur in the row. The edit window goes away.

| Row    | Edit                                       | Other actions           |
| ------ | ------------------------------------------ | ----------------------- |
| Header | Party name, party tags, address            | Add guest, delete party |
| Guest  | Name, email, phone, tags, "can bring a +1" | Remove guest            |
| Flat   | All fields of the guest and of the party   | Add guest, delete party |

- Only one row is in edit at a time.
- A failed save keeps the row in edit, with the typed text and the error.
- Delete and remove ask for a confirmation in the row.
- A party keeps at least one guest. To remove the last guest, delete the party.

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
