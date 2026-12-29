# Link previews: design (guest sites slice 7)

Date: 2026-12-29
Status: the product owner approved this design on 2026-12-29
Parent design: [Guest sites](2026-11-26-guest-sites-design.md), decision 10, "Link previews" and slice 7

## Intent

A guest gets the website link in WhatsApp or iMessage. The preview shows the names and the
wedding date, so the guest trusts the link and opens it.

## Goals

- The couple can change the wedding name and set the wedding date in one place.
- Each guest page has Open Graph tags with the names and the date.
- A preview of a locked page shows only the names and the date.

## Non-goals

- No picture in the preview. Photos come with a later block type.
- No date on the guest page itself.
- No events, times or locations. They belong to `wedding_events`.
- No `og:url` tag. It needs a full address, and the preview apps use the link itself.

## Anti-goals

- The preview of a locked page shows a page name, a page link or the password.
- The date moves by a day because of a time zone.
- A guest page ships JavaScript.

## Approaches

| Approach                                     | Result                                                                                                   |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `sites` writes the tags into the HTML        | **Picked.** Preview apps do not run JavaScript, so the tags must be in the HTML.                         |
| "Wedding details" page for the name and date | **Picked.** Later features, such as save the dates, also need the date.                                  |
| Date field on the Website page               | Rejected. It is smaller, but the date is not only for the website, and the name still has no edit field. |

## Design

### Wedding details

```
Settings > Wedding details
 Wedding name  [ Alex & Sam ]
 Wedding date  [ 12/06/2027 ]
 Link previews show the name and the date, also when the website has a password.
 [Save]
```

- The page is in the menu group "Settings", above "Members". Each member can use it.
- The name is necessary and has 1 to 200 characters. The date is optional.
- The date is a calendar day from the year 2000 to the year 2100. A past date is valid.
- Guests see a change in 30 seconds or less, without "Publish". The website link does not
  change.
- `tenants.wedding_date` holds the date. `PUT /tenants/{id}` saves the name and the date
  together. The last save wins.

### Guest site

| Page                        | `og:title`            | `og:description`        |
| --------------------------- | --------------------- | ----------------------- |
| Home                        | `Alex & Sam`          | `Saturday 12 June 2027` |
| Other page                  | `Travel – Alex & Sam` | `Saturday 12 June 2027` |
| Locked page, for all links  | `Alex & Sam`          | `Saturday 12 June 2027` |
| "Page not found" and errors | none                  | none                    |

- Each page with a title also has `og:type` with the value `website`.
- Without a date, there is no `og:description`.
- A change of the date changes the ETag of an open site.

### Deploy order

The web build makes its API types from the deployed API. Merge and deploy the API pull
request first. `sites` also works with an API that does not give the date.

## Left to the builder

Names of files and functions, icons, and the small details of the style.
