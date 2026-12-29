# Guest list: design

Date: 2026-12-29
Status: approved
Repositories: `dearest.rsvp-api` (data and endpoints), `dearest.rsvp-web` (the page)
Related: [Product vision](../../../../dearest.rsvp-api/docs/product/vision.md)

## Intent

The product owner builds this for their own wedding. They already have the details of
their guests. They need a fast way to put the guests into the app, in parties.
A party is one or more guests.

## Goals

- Add a party with one typed line.
- Add many parties with one paste.
- See, search, edit and delete all parties on one page.

## Non-goals

- No form on the wedding website. Data collection gets its own design later.
- No CSV upload, events, RSVP, tags, or messages to guests.
- No check for duplicate guests.
- No name for a party. The page shows the names of its guests.

## Anti-goals

- A paste must not save a wrong list without a preview.
- A failed save must not lose the typed text.
- The guest list must never be on the internal port or on the guest sites.

## Approaches

| Approach         | Trade-off                                                             | Result     |
| ---------------- | --------------------------------------------------------------------- | ---------- |
| Typed lines      | Fastest with the details at hand. Needs a small parser.               | **Picked** |
| Form per party   | Needs no parser. Many clicks for each party, and no paste.            | Rejected   |
| Spreadsheet grid | Good for a paste from Excel. Each row needs a party label. Most code. | Rejected   |

The product owner picked typed lines, with paste for many parties and with contact
details in the line. The rest of this document is a proposal.

## The page

The page is at `/w/$tenantId/guests`. The "Guest list" item in the navigation and the
step in the guide on the home page link to it.

```text
Guest list                              62 guests in 31 parties

Add a party
[ John Smith john@x.com, Amanda Smith 07700 900123          ]
2 guests: John Smith (john@x.com), Amanda Smith (07700 900123)

[ Search                                                    ]
John Smith, Amanda Smith                 2     Edit   Delete
Priya Patel                              1     Edit   Delete
```

### Add one party

- The text below the field shows what the app understood, while the user types.
- Enter saves the party. The field becomes empty and keeps the focus.
- If the line has an error, Enter does not save. The page shows the error.
- If the save fails, the text stays in the field.

### Add many parties

- A paste with a line break changes the field to a large text box.
- A preview shows each party. The user can correct the text, and the preview changes.
- A button, such as "Add 31 parties", saves all of them. "Cancel" goes back to the field.
- The button is not active while a line has an error. The preview shows the line number.
- The save is all or nothing.

### List, edit and delete

- The list shows the parties in the order that the user added them.
- The search looks at names, emails and phone numbers, in the browser. It shows full parties.
- Edit opens the full party: the name, email and phone of each guest, and the address of
  the party. The user can add and remove guests. A party keeps at least one guest.
- Delete asks for a confirmation in the row, as the Members page does.

## Rules of a line

1. One line is one party. The app ignores empty lines.
2. A comma or a tab separates the parts of a line.
3. In each part, a word with `@` is an email. The app removes `<` and `>` around it.
4. A run of 7 or more digits is a phone number. It can start with `+` and can hold spaces,
   `-`, `.`, `(` and `)`.
5. The remaining text is the name of a guest.
6. A part with contact details and no name belongs to the guest before it.
   So `John Smith, john@x.com` is one guest.

These are errors: contact details before the first name, an email that is not valid, and
two emails or two phone numbers for one guest.

`John & Amanda Smith` is one guest with that name. The app does not guess. The preview
shows the count, so the user can see it and use a comma.

An address has commas and line breaks, so it is not part of a line. Edit sets it.

## Data

| Table     | Columns                                                              |
| --------- | -------------------------------------------------------------------- |
| `parties` | `id`, `tenant_id`, `address` (null), `created_at`, `updated_at`      |
| `guests`  | `id`, `party_id`, `position`, `name`, `email` (null), `phone` (null) |

- A deleted tenant deletes its parties. A deleted party deletes its guests.
- `guests` is the `party_members` concept of the product vision. The shorter name also
  keeps it apart from the members of a wedding.
- Limits: name 100 characters, email 254, phone 40, address 500, and 50 guests in a party.
- Two guests can have the same email or phone. Couples often share one.
- The API stores a phone number as the user typed it, without spaces at the ends.

## API

Each route needs a verified member of the tenant. All members can edit the list.

| Method and path                                  | Purpose                                       |
| ------------------------------------------------ | --------------------------------------------- |
| `GET /tenants/{tenant_id}/parties`               | All parties with their guests                 |
| `POST /tenants/{tenant_id}/parties`              | Add 1 to 500 parties in one transaction       |
| `PUT /tenants/{tenant_id}/parties/{party_id}`    | Replace the address and the guests of a party |
| `DELETE /tenants/{tenant_id}/parties/{party_id}` | Delete a party and its guests                 |

- One typed line and a paste use the same `POST`. Order in the request is order in the list.
- In a `PUT`, a guest with an `id` keeps that `id`. A guest without one is new. The API
  deletes a guest that is not in the body. Stable IDs let RSVP refer to a guest later.
- A guest `id` that is not in this party gives `400`.
- A party of a different tenant gives `404`.
- If two members edit the same party, the last save wins.

## Tests

- Parser: unit tests for each rule and each error above.
- API: integration tests for each route, the limits, all-or-nothing `POST`, stable guest
  IDs, and access from a different tenant.
- Page: a manual check in the local stack, with one line, a paste, edit and delete.

## Delivery

1. API: one migration, the routes, and the README (routes, migrations and rollback).
   Deploy it first, because the web client comes from the deployed API spec.
2. Web: the parser, the page, the navigation link, the guide text without the form, and the
   README.

## Left to the builder

- The layout details of the edit window and the preview.
- The exact text of the messages.
