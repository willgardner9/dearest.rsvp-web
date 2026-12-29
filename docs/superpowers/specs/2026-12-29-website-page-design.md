# Website page: design

Date: 2026-12-29
Status: the product owner approved this design on 2026-12-29

## Intent

A couple edits the website with more space and a clear order on the page. They find each
part, and they see the site while they edit it.

## Goals

- The editor uses the full width of the screen.
- The page has three tabs: "Pages", "Theme" and "Settings".
- The "links stop working" warning shows only when the couple changes a link.
- The site has one theme, Classic. The accent colour and the background colour stay.
- The app has no "30 seconds" text.

## Non-goals

- No full screen mode.
- No API change.
- No change to the fonts of the app itself.

## Anti-goals

- A change of tab loses text, a save or the state of a text editor.
- A guest page downloads a font file, or asks a third party for a font.
- The preview and the guest page show different colours or fonts.

## Approaches

| Approach                 | Result                                                         |
| ------------------------ | -------------------------------------------------------------- |
| Three tabs               | **Picked.** Each part has a clear place.                       |
| Full screen mode         | Rejected. It hides the navigation and needs an exit control.   |
| One long page with cards | Rejected. It is a small change, but "Theme" stays low on page. |

## Design

### Layout

The product owner changed this part on 2026-12-29, after the first build. It replaces the
collapsible sidebar.

- The app has no sidebar. The header has the pages that work: "Home" and "Website".
- The account menu has "Wedding details", "Members", the wedding switcher and "Log out".
- On a small screen, a menu button shows the pages. The site link shows only its icon.
- The address in the header is a link. It opens the site in a new tab.
- On a wide screen, the preview is at the left and the editor panel is at the right. The
  tabs are at the top of the panel. A wedding without a site shows only the "Create
  website" form, with no tabs.

### Pages and Theme tabs

The two tabs have the same preview and the same publish bar.

- "Pages" has a flat list of the pages and the text of the selected page.
- "Theme" has the accent colour, the background colour, the contrast warning and a button
  "Use Classic colours". The button removes the colours of the couple.
- The editor stays mounted on all three tabs.
- On a narrow screen, the "Edit" and "Preview" control stays.

### Settings tab

The preview stays at the left. The panel has two separate cards: "Website link" and "Who can see the website". Each card has its own
save button.

### Warnings and messages

- The website link field and the page link field show the warning only when the value is
  not equal to the saved value.
- "Saved. Guests see the change in 30 seconds or less." becomes "Saved."
- "Published. Guests can see the changes in 30 seconds or less." becomes "Published."
- "Changes can take up to 30 seconds to show." goes away.

### Theme data

- The document keeps the optional `theme` object with `accent` and `background`.
- The app ignores `preset` and `fonts` in an old document. The document stays valid.
- WARNING: A site that uses Modern, Garden or Evening gets the Classic colours, unless
  the couple changed a colour. This also applies to the published site.
- Classic uses Georgia for headings and the system font for text.
- Delete the other presets, the font list, the five `@fontsource-variable` packages in
  `packages/blocks`, the font CSS and the font preload.

## Left to the builder

Names of files and functions, icons and spacing.
