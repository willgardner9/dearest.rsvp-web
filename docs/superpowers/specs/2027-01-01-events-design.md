# Events and invites: design

Date: 2027-01-01
Status: for review
Repositories: `dearest.rsvp-api` (data and endpoints), `dearest.rsvp-web` (the pages)
Related: [Product vision](../../../../dearest.rsvp-api/docs/product/vision.md)

## Intent

A wedding can have more than one event, such as the ceremony, the reception and golf on
the next day. Not each guest goes to each event. The couple records the events and the
people that they invite to each event. A later RSVP design uses this data.

## Goals

- Add, change and delete the events of a wedding.
- Choose the people that the couple invites to each event.
- Invite many people fast: all guests, a full party, or a tag.

## Non-goals

- No RSVP questions and no replies.
- No events on the guest website or in link previews.
- No invite controls on the guest list page.
- No end time and no time zone. (The RSVP design adds a time zone: see `2027-01-02-rsvp-design.md`.)
- No messages to guests.

## Anti-goals

- The app must not invite a new guest without an action of a member. A new plus one is
  the one exception (see "Invites").
- A save by one member must not remove the invites that a different member added.
- The internal port must not give events or invites. (The RSVP design replaces this rule: see `2027-01-02-rsvp-design.md`.)

## Approaches

The product owner picked the scope: events and invites, without RSVP questions. The
storage of invites is a proposal of the author.

| Approach                      | Trade-off                                                          | Result     |
| ----------------------------- | ------------------------------------------------------------------ | ---------- |
| One row for each guest, event | Exact. RSVP can use the same pair. A new guest needs a tick.       | **Picked** |
| Rules by tag or party         | A new guest joins automatically. Exceptions are hard to see.       | Rejected   |
| A list of IDs on the event    | One table less. The database cannot remove the ID of an old guest. | Rejected   |

## Data

| Table            | Column                     | Type                                |
| ---------------- | -------------------------- | ----------------------------------- |
| `wedding_events` | `id`                       | uuid, primary key                   |
| `wedding_events` | `tenant_id`                | uuid, not null, deletes with tenant |
| `wedding_events` | `name`                     | text, not null                      |
| `wedding_events` | `date`                     | date, null                          |
| `wedding_events` | `start_time`               | time, null                          |
| `wedding_events` | `place`                    | text, null                          |
| `wedding_events` | `note`                     | text, null                          |
| `wedding_events` | `created_at`, `updated_at` | timestamp with time zone, not null  |
| `event_invites`  | `event_id`                 | uuid, not null, deletes with event  |
| `event_invites`  | `guest_id`                 | uuid, not null, deletes with guest  |

The primary key of `event_invites` is the pair `event_id`, `guest_id`.

Limits: name 100 characters, place 200, note 1000, and 50 events for a wedding. The year of
a date is from 2000 to 2100. A time has hours and minutes. It is the local time of the place.

## API

All routes need a member of the wedding.

| Method and path                                       | Purpose                               |
| ----------------------------------------------------- | ------------------------------------- |
| `GET /tenants/{tenant_id}/events`                     | All events, each with its `guest_ids` |
| `POST /tenants/{tenant_id}/events`                    | Add an event                          |
| `PUT /tenants/{tenant_id}/events/{event_id}`          | Change the details of an event        |
| `DELETE /tenants/{tenant_id}/events/{event_id}`       | Delete an event and its invites       |
| `POST /tenants/{tenant_id}/events/{event_id}/invites` | Add and remove invites                |

The body of an event has `name`, `date`, `start_time`, `place` and `note`. All fields are
required. All except `name` can be null.

The body of the invites route is `{ "add": [guest_id], "remove": [guest_id] }`. The response
is the event. The route follows these rules:

- It changes only the IDs in the body. It does not replace the full list.
- An ID to add that is not a guest of the wedding gives `400`. The API then changes nothing.
- It ignores an ID to add that has an invite, and an ID to remove that has no invite.

The list of events is in the order of date and start time. An event without a date is
last. An event without a time is last on its date. The creation order decides a tie.

## Invites

- The database holds an invite for a person, not for a party.
- A new guest has no invites.
- A new plus one gets the invites of its host. The API does this when it saves a party.
- A member can remove the invite of a plus one. A later save of the party does not add it again.
- A guest keeps the invites after an edit, because the guest keeps the ID.

## Pages

### Events: `/w/$tenantId/events`

The navigation gets an "Events" item between "Home" and "Website". The step in the guide on
the home page links to this page. The guide text no longer names the questions for guests.

```text
Events                                                [ Add event ]
Ceremony    Sat 12 Jun  14:00   St Mary's     84 invited
Reception   Sat 12 Jun  17:00   The Barn      96 invited
Golf        Sun 13 Jun  10:00   Links Club    12 invited
```

- An empty page shows the text "Add your first event" and the button.
- A click on the row of an event opens it in a drawer, on the "Guests" tab.
- The "Details" tab is the first tab. It has the form of the event, "Save" and "Delete event".
- "Delete event" asks first. The question gives the name and the number of invites.
- "Add event" opens the drawer with the form only. A new event has the wedding date.
- "Create and add guests" saves a new event. The drawer then shows its "Guests" tab.

### Invites: `/w/$tenantId/events/$eventId`

```text
Golf                                                   X
Sun 13 Jun 10:00 · Links Club
[ Details ]  [ Guests ]
[    Invited (2)    |    Not invited (38)    ]
[ Search names, or pick a tag                      v ]
[ ] Select all (3)
[x] John Smith   #family                      The Smiths
[x] TBC guest    #family             Guest of John Smith
[ ] Priya Patel  #uni
==========================================================
                                      [ Invite 2 to Golf ]
```

The invites are the "Guests" tab of the event drawer. The address of the event stays.

- Each person is one row. Two lists show who is invited and who is not.
- A tick only selects a person. The button at the bottom invites or removes the selected
  people of the list.
- A tick on a host changes its plus ones also. A tick on a plus one changes only that one.
- The search box also lists the tags. The selected tag shows in the box, with an "x" to
  remove it. It shows only the people of the tag, and a search by name can limit them. A
  party tag names all people of the party. A guest tag names that person and the plus ones
  of that person.
- Each tag has its own colour, the same in the guest list and in the drawer.
- The date and the place of the event are in the header of the drawer, below the name.
- "Select all" selects the people on the screen. A tick stays when the filter hides its
  row, and the bar gives the number of those.
- A remove asks first, in a dialog.
- A save changes the lists at once. If the save fails, the people go back and the bar
  shows the error.
- An empty guest list shows a link to the guest list page.

## Tests

- API: each route, the access of a non-member, the limits, an ID of a different wedding,
  the invites of a new plus one, and the removal of invites with a guest or an event.
- Web: the order and text of events, the state of a party box, and the IDs for each click.

## What the builder decides

The components, the file names and the exact texts of errors. Follow the patterns of the
guest list.
