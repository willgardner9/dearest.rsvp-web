# Theme: design (guest sites slice 5)

Date: 2026-12-28
Status: the product owner approved this design on 2026-12-28
Parent design: [Guest sites](2026-11-26-guest-sites-design.md), "Theme" and slice 5

## Intent

A couple makes the site match the invitation without design work. They pick a preset,
colours and a font pair.

## Goals

- The couple can pick a preset, any accent colour, any background colour and a font pair.
- The preview shows each change at once. Guests see the theme after "Publish".
- The text stays readable on each background.
- A guest downloads only the fonts of that site, from our server.

## Non-goals

- No API change. The API checks only the size and the version of a document.
- No theme for one page or one block. The theme applies to all pages.
- No free choice of the text colour. No upload of a font.
- No change of the 404 page and the 503 page. They do not know the site.

## Anti-goals

- A site without a theme looks different after this change.
- A bad theme value breaks a page or puts CSS from the document into the page.
- A guest page ships JavaScript, or asks a third party for a font.
- The preview and the guest page show different fonts or colours.

## Approaches

| Approach                                      | Result                                                                               |
| --------------------------------------------- | ------------------------------------------------------------------------------------ |
| Any colour, with a contrast warning           | **Picked.** The couple can match an invitation. The warning does not stop "Publish". |
| A fixed list of colours                       | Rejected. It is always readable, but it can miss the colour of the couple.           |
| CSS variables in the `style` of the page root | **Picked.** `<SitePage>` does it, so the preview and the guest page are the same.    |
| One CSS file for each theme                   | Rejected. It cannot hold any colour.                                                 |

## Design

### Presets

| Preset  | Background | Accent    | Font pair                          |
| ------- | ---------- | --------- | ---------------------------------- |
| Classic | `#ffffff`  | `#9c3d54` | Georgia and the system font        |
| Modern  | `#f6f6f4`  | `#1f4e5f` | Jost and Jost                      |
| Garden  | `#f7f5ec`  | `#4d6b3c` | Cormorant Garamond and Nunito Sans |
| Evening | `#1e2433`  | `#e0b872` | Playfair Display and Source Sans 3 |

### Data

The document gets an optional `theme` object: `preset`, and the optional overrides
`accent`, `background` and `fonts`. A colour is `#` and six hexadecimal digits.

- A document without a theme gives Classic, which is the look of today.
- Each bad value uses the value of the preset. A bad preset gives Classic.
- The document stays valid with a bad theme. Unknown fields stay in the document.

### Colours

- The text is `#2b2622` if its contrast on the background is 4.5 or more. If not, the text
  is `#000000` or `#ffffff`: the one with more contrast. This always gives 4.5 or more.
- The editor shows a warning if the contrast of the accent on the background is less than
  4.5. The warning does not stop a save or "Publish".

### Fonts

- The font files are self-hosted, with `font-display: swap`. Their licence is OFL-1.1.
- The files cover the Latin and extended Latin letters. Other letters use the system font.
- The text fonts also have italic files, because the couple can write italic text.
- The guest page preloads the basic Latin files of its font pair. Classic has no font file.

### Editor

A "Theme" section is below the page folder, on all pages of the editor. It is closed at
the start.

- **Presets:** four buttons with the name in the heading font and the colours. A preset
  replaces the colours and the fonts that the couple changed.
- **Accent colour** and **Background colour:** a field with a colour picker. An incomplete
  value shows an error, and the draft keeps the last good value.
- **Fonts:** a list of the four pairs.

A theme change uses the same save, conflict and publish steps as a text change.

## Left to the builder

Names of files and functions, the style of the section, and the exact text of the warning.
