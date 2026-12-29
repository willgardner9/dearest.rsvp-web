# Password gate: design (guest sites slice 6)

Date: 2026-12-28
Status: the product owner approved this design on 2026-12-28
Parent design: [Guest sites](2026-11-26-guest-sites-design.md), "Security stance", "Gate page" and slice 6

## Intent

A couple sets one shared password for the website. It keeps strangers and search engines
out. It is a handshake, not real security.

## Goals

- The couple can select who can see the website: anyone with the link, or only guests with
  the password.
- A visitor without the password sees only the gate page: the names, the text of the couple
  and the password form.
- The couple can add text to the gate page, and the preview shows it.
- A guest enters the password one time on each device.

## Non-goals

- No PIN. The API continues to reject it.
- No rate limit, no signed cookie and no encrypted password (see "Security stance").
- No link that holds the password.
- No own name, link or theme for the gate page.

## Anti-goals

- A visitor without the password can read a page, a page name or a page link of the site.
- A guest page ships JavaScript.
- A site that is open looks different after this change.
- A save of the password changes the website link that a different member saved.

## Approaches

| Approach                        | Result                                                                           |
| ------------------------------- | -------------------------------------------------------------------------------- |
| `sites` checks the password     | **Picked.** The gated pages stay on the server, and the cache continues to work. |
| The browser checks the password | Rejected. The HTML sends the gated pages to strangers.                           |
| The API checks each password    | Rejected. It adds a call to the API for each guest page.                         |

## Design

### Settings

```
Who can see the website
 (•) Anyone with the link
 ( ) Only guests with the password
     Password [ sunflower ] [Copy]
 [Save]
```

- The section is below the website link. It shows only after the couple makes the website.
- A new website is open. A change is live in 30 seconds or less, without "Publish".
- The password has 1 to 100 characters. The API removes the spaces at each end.
- "Anyone with the link" keeps the old password in the API for later.
- In `PUT /tenants/{id}/site/settings`, each field is optional. The API does not change a
  field that is not in the body. The first save must have the slug.
- `GET /tenants/{id}/site` also gives the password to a member.

### Gate page in the editor

- "Password page" is the last row of the page folder. The couple cannot rename, move or
  remove it.
- The editor says "Everyone with the link can see this page." On an open site, it also says
  "Guests see it only when the website has a password."
- Its text uses the draft and "Publish", as all other pages.
- The preview shows the page with the form. The form in the preview does nothing.

### Guest site

- On a password site, each page link shows the gate page, also a link to an unknown page.
  So a stranger cannot find the page names. After the unlock, an unknown page gives 404.
- The gate page has the theme of the site and no navigation.
- The check ignores capital letters and the spaces at each end.
- **Correct password:** `sites` sets the cookie and sends the guest to the page that the
  guest asked for. The cookie is for this site only, for 90 days.
- **Wrong password:** the gate page shows "That password is not correct. Try again."
- A new password locks out all guests until they enter it.
- The gate page and the pages behind it have `Cache-Control: private, no-store` and
  `X-Robots-Tag: noindex`.
- A site with the level `pin` gives 404, as before.

### Deploy order

The web build makes its API types from the deployed API. Merge and deploy the API pull
request first.

## Left to the builder

Names of files and functions, icons, and the small details of the style.
