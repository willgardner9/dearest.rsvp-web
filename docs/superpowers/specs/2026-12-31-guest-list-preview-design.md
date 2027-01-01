# Guest list: add parties with a live preview

Date: 2026-12-31
Status: approved
Repository: `dearest.rsvp-web` only. The API does not change.
Changes: the "Add one party" and "Add many parties" parts of
[the guest list design](2026-12-29-guest-list-design.md)

## Intent

The page does not give examples, and it does not explain what a party is.
The content sits tight in the top left corner. A user must be able to add
guests correctly the first time.

## Goals

- Show examples of correct input.
- Show how the app groups guests into parties, while the user types.
- Use one text box for one party and for many parties.
- Give the page more space.

## Non-goals

- No change to the rules of a line, the API, or the data.
- No change to the search, the table, or the edit window.

## Anti-goals

- The page must not save a list that the user did not see in the preview.
- A failed save must not lose the typed text.

## Approaches

| Approach                 | Trade-off                                           | Result     |
| ------------------------ | --------------------------------------------------- | ---------- |
| A. Centered column       | Smallest change. The user sees one party at a time. | Rejected   |
| B. List with help panel  | Help stays visible. The user must read it.          | Rejected   |
| C. Text box with preview | Shows the grouping. Enter does not save.            | **Picked** |

## The page

```text
        Guest list                                      9 guests in 4 parties

        Add guests
        One line is one party: the people who get one invitation.

        +---------------------------+   +---------------------------+
        | Priya Patel               |   | Preview: 2 parties        |
        | John Smith, Amanda Smith  |   | [Priya Patel]             |
        |                           |   | [John Smith][Amanda Smith]|
        +---------------------------+   +---------------------------+
                                                        [ Add 2 parties ]

        [ Search                                                    ]
        Party                                    Guests
```

The product owner picked the text box and the preview. The details below are
a proposal.

### Layout

- The content is one centered column, at most 960 px wide, with more space
  above the heading.
- The text box and the preview are side by side. On a small screen, the
  preview is below the text box.

### Text box

- The box always accepts many lines. The one-line field and the change of
  mode on paste go away.
- Enter starts a new line. The button saves. Cmd+Enter or Ctrl+Enter also saves.
- After a save, the box becomes empty and keeps the focus.
- If the save fails, the text stays in the box and the page shows the error.

### Preview

- An empty box shows examples in the preview panel:

  | Example                                | Text in the panel     |
  | -------------------------------------- | --------------------- |
  | `Priya Patel`                          | One guest             |
  | `John Smith, Amanda Smith`             | Two guests, one party |
  | `Sam Lee sam@example.com 07700 900123` | With email and phone  |

- Each party is one row. Each guest is one chip, with the email and phone.
- A line with an error shows its line number and the error in red.
- The line with the cursor does not show its error until the cursor leaves the
  line or the box. This stops a red message during the typing of an email.
- The button is not active while the box is empty or a line has an error.
- The limit of 500 parties stays.

### Empty list

- The text "No guests yet. Add your first party above." goes away. The examples
  replace it.

## Tests

- Unit tests for the new logic, for example which errors the preview shows.
- Remove `hasManyLines` and its tests, because nothing uses it.
- Manual check in the local stack: type one party, paste many, make an error,
  and use a narrow screen.

## Left to the builder

- The exact spacing, colors, and messages.
