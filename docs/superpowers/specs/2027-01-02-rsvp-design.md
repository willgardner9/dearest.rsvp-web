# RSVP: design

Date: 2027-01-02
Status: approved
Repositories: `dearest.rsvp-api` (data and endpoints), `dearest.rsvp-web` (the app and the guest site)
Related: [Events and invites](2027-01-01-events-design.md),
[Guest identification](../../../../dearest.rsvp-api/docs/superpowers/specs/2027-01-01-guest-identification-design.md),
[Product vision](../../../../dearest.rsvp-api/docs/product/vision.md)

## Intent

The couple needs to know who comes to each event, and the answers that the event needs, such
as a meal choice. Guests reply on the wedding website. The author assumes that the purpose is
correct numbers for each event without a message to each guest.

## Goals

- The couple sets questions for each event.
- Each invited guest has one reply for each event. One person can reply for the full party.
- A guest replies on the wedding website, on a phone, without an account.
- The couple sees the replies and the answers for each event.

## Non-goals

- No messages to guests and no reminders.
- No export, and no replies on the guest list page.
- No questions for a full party or for the full wedding.
- No email to the couple after a reply.
- No rate limit on the name search. This agrees with the identification design.

## Anti-goals

- A guest must not see an event if nobody in the party has an invite to it.
- A guest must not see an email, a phone number, an address or a tag.
- A log must not hold an answer. An answer can be about health.

## Decisions

The product owner decided:

1. Questions and replies are for each event and for each invited guest.
2. Guests reply on the wedding website.
3. Each event has an optional reply-by date. Guests can change a reply until that date. After
   it, only the couple can change a reply.
4. Each event has a time zone. The reply-by date uses the time zone of its event.

The product owner approved the other rules of this document, which the author proposed.

## Approaches

Storage of answers:

| Approach                       | Trade-off                                                              | Result     |
| ------------------------------ | ---------------------------------------------------------------------- | ---------- |
| One row for each answer        | The database removes the answers of a deleted question. Easy to count. | **Picked** |
| One JSON value for each reply  | One table less. Old answers stay after a question goes.                | Rejected   |
| Questions in the site document | One editor. A question then needs a publish, and can lose its replies. | Rejected   |

The form on the guest site:

| Approach                     | Trade-off                                                          | Result     |
| ---------------------------- | ------------------------------------------------------------------ | ---------- |
| A plain HTML form            | Fast, and the same as the password form. Errors need a page load.  | **Picked** |
| A form with JavaScript       | Immediate errors. It adds the first script to the guest site.      | Rejected   |
| A page in the app for guests | Guests leave the wedding website. This does not agree with item 2. | Rejected   |

## How a guest arrives

Each party has an invite link, `dearest.rsvp/to/<slug>?invite=<token>`. The API has this data
now, but the guest site and the app do not use it.

- The guest list gets "Copy link" for each party. It needs a website link. Without one, the
  button is not active and tells the couple to set up the website.
- The guest site checks the token, keeps the party in a cookie, and redirects to an address
  without the token.
- An invite link to Home opens the RSVP page if the site has one. Thus a new page link does
  not break the invite links that the couple sent.
- The site ignores a token that is not valid. The guest continues as a visitor without a link.
- An invite link opens a site that has a password.

A guest without a link opens the RSVP page and types a full name.

- One match selects the party. With more than one match, the guest picks a party by its names.
- No match shows: "We cannot find that name. Try your full name as on the invitation."
- A name search never replaces the password of the site.

The cookie holds the way and the value: the token of a link, or the party ID of a search. Only
the token opens a site with a password. The cookie has the attributes and the life of the gate
cookie. The RSVP page shows the names of the party and a "Not you?" button, which removes the
cookie.

**Known limit:** the name search is not proof. A person who can open the site and who knows a
full name can see and change the replies of that party, which include dietary needs.

## The RSVP page on the guest site

The page has the kind `rsvp` in the site document. The couple adds it with "Add RSVP page" in
the page list. The button goes away when the site has the page. The couple can rename, move
and remove the page, and put text above the form. Home cannot be the RSVP page. The preview
in the app shows an example form.

```text
RSVP
Reply for John Smith and Priya Patel            [ Not you? ]

Ceremony
Sat 12 Jun · 14:00 · St Mary's         Reply by Sat 1 May (London time)
  John Smith     (•) Coming  ( ) Not coming
  Priya Patel    ( ) Coming  (•) Not coming

Reception
Sat 12 Jun · 17:00 · The Barn          Reply by Sat 1 May (London time)
  John Smith     (•) Coming  ( ) Not coming
     Meal *          [ Beef           v ]
     Dietary needs   [                  ]
  Guest of John Smith
     Name            [                  ]
                 (•) Coming  ( ) Not coming

                                        [ Send reply ]
```

- Events are in the order of the events page. Each event shows only its invited people.
- The page also shows the note of an event.
- The questions of a person show only after "Coming". CSS does this. A browser that cannot do
  it shows all questions, and the server ignores the answers of a person who does not come.
- A person without a choice has no reply. The party can send the other replies.
- A required question needs an answer only from a person who comes.
- A guest can give or change the name of a plus one. The name can stay empty. The name goes to
  the guest list. The field shows one time, at the first open event of the plus
  one.
- An error saves nothing. The page shows the error at the field and keeps the other values.
- After a good save, the page says "Thank you. We saved your reply."
- After the reply-by date, the event shows the replies as text, and "Replies are closed. Contact
  the couple to change your reply."
- A party without an invite sees "There is nothing to reply to yet."
- No cache keeps the page, and no search engine shows it.

If two people of a party reply at the same time, the last save wins.

## Time zone of an event

Each event has a time zone, as an IANA name such as `Europe/London`. The date, the start time
and the reply-by date of the event use it.

- The "Details" tab gets a "Time zone" field with a search. It is required.
- A new event gets the time zone of the last event that the couple added. The first event gets
  the time zone of the browser.
- A change of the time zone keeps the date and the time as the couple typed them.
- The migration gives `UTC` to each event that exists. The couple must correct it.
- The API accepts only a name that it knows. All other names give `400`.

This replaces the rule "no time zone" of the events design.

## Reply-by date

The reply-by date is a day in the time zone of the event. The last day is included. Replies
close at the start of the next day in that time zone. Example: an event in `Europe/London`
with the date 1 May 2027 closes at 2 May 2027 00:00 in London, which is 1 May 23:00 UTC.

The RSVP page shows the city of the time zone with the date: "Reply by Sat 1 May (London time)".

An event without the date stays open. The API decides if an event is open. The app and the
guest site do not calculate it.

## The event drawer in the app

The drawer gets two tabs after "Details" and "Guests": "Questions" and "Replies".

Questions:

```text
Reply by   [ Sat 1 May 2027 ]
1  Meal            Pick one   Required    Beef, Fish, Vegan
2  Dietary needs   Text
[ Add question ]                                  [ Save ]
```

- A question has a text, a type and a "Required" box. The types are "Text" and "Pick one".
- The couple can change the order. The type cannot change after the first save.
- A save goes live at once. It does not need a publish of the website.
- A new text for a question or an option keeps the answers.
- If a deleted question or option has answers, the app asks first and gives the number. The
  API then deletes those answers.
- A reply from before a new required question stays. Its answer is empty until the next save.

Replies:

```text
12 coming · 3 not coming · 5 no reply
Meal: Beef 7 · Fish 4 · Vegan 1
John Smith     Coming       Beef     No nuts      [ Edit ]
Priya Patel    Not coming                         [ Edit ]
Guest of John  No reply                           [ Edit ]
```

- The couple can enter, change or clear a reply at all times. Required questions do not block
  the couple.
- The app asks first when the couple deletes an event, or removes an invite, that has replies.
  The question gives the number of replies.

## Data

| Table             | Column        | Type                                                    |
| ----------------- | ------------- | ------------------------------------------------------- |
| `wedding_events`  | `time_zone`   | text, not null                                          |
| `wedding_events`  | `reply_by`    | date, null                                              |
| `event_questions` | `id`          | uuid, primary key                                       |
| `event_questions` | `event_id`    | uuid, not null, deletes with event                      |
| `event_questions` | `position`    | integer, not null                                       |
| `event_questions` | `kind`        | text, `text` or `choice`                                |
| `event_questions` | `label`       | text, not null                                          |
| `event_questions` | `required`    | boolean, not null                                       |
| `event_questions` | `options`     | jsonb, a list of `id` and `label`, empty for `text`     |
| `rsvps`           | `event_id`    | uuid, with `guest_id` the primary key                   |
| `rsvps`           | `guest_id`    | uuid, the pair deletes with its row in `event_invites`  |
| `rsvps`           | `attending`   | boolean, not null                                       |
| `rsvps`           | `updated_at`  | timestamp with time zone, not null                      |
| `rsvp_answers`    | `event_id`    | uuid, with `guest_id` and `question_id` the primary key |
| `rsvp_answers`    | `guest_id`    | uuid, the pair deletes with its row in `rsvps`          |
| `rsvp_answers`    | `question_id` | uuid, deletes with the question                         |
| `rsvp_answers`    | `value`       | text, not null. For `choice`, the ID of the option      |

- No row in `rsvps` means no reply.
- A change to "Not coming" deletes the answers of that reply.
- A removed invite deletes the reply. A new invite does not bring it back.

Limits: 20 questions for an event, 200 characters for a question, 2 to 20 options, 100
characters for an option, and 500 characters for an answer.

## API

Routes for a member of the wedding:

| Method and path                                                    | Purpose                                                  |
| ------------------------------------------------------------------ | -------------------------------------------------------- |
| `GET /tenants/{tenant_id}/events`                                  | Adds `time_zone`, `reply_by` and `questions` to an event |
| `PUT /tenants/{tenant_id}/events/{event_id}/questions`             | Replace `reply_by` and the questions                     |
| `GET /tenants/{tenant_id}/events/{event_id}/replies`               | The replies of the event                                 |
| `PUT /tenants/{tenant_id}/events/{event_id}/replies/{guest_id}`    | Enter or change a reply                                  |
| `DELETE /tenants/{tenant_id}/events/{event_id}/replies/{guest_id}` | Clear a reply                                            |

The bodies of `POST` and `PUT` for an event get `time_zone`, which is required.

Each event response also has `replies_open`. A question with an `id` keeps its answers. A
question with the `id` `null` is new. The same rule applies to an option. A different type for
a question that exists gives `400`. A reply for a guest without an invite gives `404`.

Routes on the internal port, for the guest site:

| Method and path                                      | Purpose                                   |
| ---------------------------------------------------- | ----------------------------------------- |
| `GET /internal/sites/{slug}/parties/{party_id}/rsvp` | The events, people, questions and replies |
| `PUT /internal/sites/{slug}/parties/{party_id}/rsvp` | Save replies and the names of plus ones   |

- Both give `404` for a party of a different wedding and for a site that is not published.
- The two identification routes do not change.
- The save changes only the pairs of event and guest in the body. It saves all or nothing.
- A bad answer gives `400` with a code for each pair and question, so the page can show the error.
- A closed event gives an error for that event. The page then shows its saved replies.
- A pair without an invite, or a question that does not exist now, gives `409`. The page loads
  again with the new data and keeps the values that are still valid.
- The guest can change only the name of a plus one of the party.
- The save locks the events first, then the party, in the order of the event invites save.

The events design says that the internal port must not give events. This design replaces that
rule: the port gives only the events of the selected party.

## Delivery

Each slice works for a user when it is complete. The API change goes live before the web change.

| Slice                | Result                                                                                                                                                            |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Reply to an event | The time zone of an event, "Copy link", the cookie, the name search, the RSVP page with "Coming" and "Not coming", plus one names, and a read-only "Replies" tab. |
| 2. Questions         | The "Questions" tab, the questions on the RSVP page, and the answers and totals in "Replies".                                                                     |
| 3. Control           | The reply-by date, and replies that the couple enters, changes or clears.                                                                                         |

## Tests

- API: the access of a non-member, a party of a different wedding, a guest without an invite,
  the limits, each delete rule, the closed event, the exact close time, and a save that fails
  without a change.
- Guest site: the link on an open site and on a password site, a bad token, no token in the
  address after the redirect, a party ID that does not open the password, the name search with
  zero, one and two matches, the values after an error, and the cache headers.
- App: the one RSVP page rule, the question form, the totals, and the texts of the warnings.

## What the builder decides

The components, the file names, the error codes and the exact texts of errors. Follow the
patterns of the events drawer and of the password form.
