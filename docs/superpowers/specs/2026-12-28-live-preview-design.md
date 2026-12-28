# Live preview: design (guest sites slice 3)

Date: 2026-12-28
Status: approved on 2026-12-28
Parent design: [Guest sites](2026-11-26-guest-sites-design.md), "Preview" and slice 3

## Intent

A couple sees the draft of the website while they edit it, as guests will see
it. Thus the couple can publish without a surprise.

## Goals

- The Website page shows the draft of the home page in an iframe. Each edit
  shows at once, also before the save.
- The couple can select a phone, a tablet or a desktop width.
- The preview uses the same component and the same CSS as the live site.

## Non-goals

- No API change, no preview on `dearest.rsvp`, and no link to share a draft.
- No page list, no theme and no gate page. Slices 4, 5 and 6 add them.

## Anti-goals

- The preview shows something different from the live site.
- A different website can put a page of the builder in a frame.
- Guests download JavaScript or builder code.

## Approaches

| Approach                                 | Result                                                                                                                       |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| A small separate page of the builder app | **Picked.** The build gives the page only the block CSS. It needs one `nginx` exception, because the app forbids all frames. |
| A React portal into an empty iframe      | Rejected. We must copy the block CSS into the iframe by hand. The preview and the live site can then become different.       |

Layout: the product owner picked the side-by-side layout. The other option was
a button that opens the preview over the editor.

## Design

- **Wide screen (75em or more):** the editor is on the left. The preview is on
  the right, and it stays in view while the editor scrolls.
- **Small screen:** an "Edit / Preview" switch shows one part at a time. The bar
  with "Publish", the save status and the alerts shows in the two views.
- **Widths:** phone 390 px, tablet 768 px, desktop 1280 px. Phone is the
  default. The iframe always has the full width. If the space is smaller, CSS
  scales the iframe down, so the page keeps its correct layout.
- **Page:** `/preview.html` is a second HTML page of `apps/app`. It renders
  `<SitePage>` and has no Mantine, no router and no API calls.
- **Data:** the builder sends the wedding name and the draft with
  `postMessage`, when the iframe loads and after each edit. The page accepts a
  message only from its parent window on the same origin.
- **Links:** a link in the preview opens a new tab.
- **Shared CSS:** the page margin reset moves from `apps/sites` to
  `packages/blocks`. The two apps import it.
- **Frames:** `nginx` sends `X-Frame-Options: SAMEORIGIN` for `/preview.html`
  only. All other pages keep `DENY`.

## Left to the builder

The names of files and functions, and the small details of the style.
