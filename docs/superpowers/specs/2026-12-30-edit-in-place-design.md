# Edit in place: design

Date: 2026-12-30
Status: the product owner approved this design on 2026-12-30
Parent design: [Guest sites](2026-11-26-guest-sites-design.md)
Replaces: the "Pages" block forms of the
[Website page design](2026-12-29-website-page-design.md)

## Intent

A couple edits the website on the page itself, as in Notion. Now they type in a form at
the side and look at a separate picture of the page.

## Goals

- The couple clicks text on the page and types.
- The couple adds, moves and removes blocks on the page.
- A text block is one text that the couple can format. It has no separate heading field.
- A new block type fits in later without a change to the shared block controls. The
  product owner expects a picture, a picture gallery and a countdown.

## Non-goals

- No new block type. Text is the only one.
- No "/" menu. It comes with the second block type.
- No file storage for pictures.
- No undo for a block that the couple added, moved or removed. Undo works for the text in
  a block.
- The page does not show the couple's names. A couple writes them in a text block if they
  want them. Only the browser tab, link previews and screen readers get the names.
- No API change.

## Anti-goals

- The page shows something different from the live site while the couple edits it.
- Guests download the editor or other JavaScript.
- A change of tab, page or width loses text.

## Constraints

- The product is in development. Backward compatibility is not necessary, and saved
  websites can break. This suspends the "add only" rule of the parent design.
- Blocks do not import Mantine. The preview page must not import it either.

## Approaches

Where the editor runs:

| Approach                        | Result                                                                                                                                     |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Inside the framed preview       | **Picked by the product owner.** The styles and the widths are the same as on the live site. The page and the builder must exchange edits. |
| Directly in the builder         | Rejected. The app styles can change the page, and a phone width follows the window. The page and the live site can then become different.  |
| Edit in the builder, plus frame | Rejected. There are two views to maintain, and the couple must still compare them.                                                         |

What a block is:

| Approach               | Result                                                                                                                                   |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| A block is a section   | **Picked.** A picture or a countdown is one thing to add, move and remove. A text block works the same way and can have many paragraphs. |
| Each line is one block | Rejected. It gives no benefit to the block types that come later.                                                                        |

## Design

### Text block

- The content is `{ body: RichTextDoc }`. The `heading` field goes away.
- The rich text format gets a heading node with two levels: "Heading" (`h2`) and
  "Subheading" (`h3`). The other formats stay: bold, italic, link, bullet list and
  numbered list.
- There is no conversion. An old block keeps its text and loses its heading.
- A block with no text shows nothing to a guest.

### Editing on the page

```
        Alex & Sam
     Home  Travel  Stay

          Travel               <- page title, click to edit

 + ⠿  Getting there            <- a line with the format "Heading"
      Fly to Pisa, then [take the] train
                      ┌─────────────────────────┐
                      │ Text v  B  I  Link  • 1. │
                      └─────────────────────────┘
 + ⠿  Write something…
```

- **Text:** a click puts the cursor in the text. Enter makes a new paragraph in the same
  block.
- **Toolbar:** it shows when the couple selects text. It has the line format (Text,
  Heading, Subheading), bold, italic, link, bullet list and numbered list. On a touch
  screen, it shows at the top of the block that has the focus, because the phone shows
  its own menu at the selection.
- **Shortcuts:** "# " makes a heading, "## " makes a subheading, "- " makes a bullet list
  and "1. " makes a numbered list, at the start of a line.
- **Pasted text:** it keeps only the formats that the block has. A pasted `h1` becomes a
  heading.
- **Links in text:** a click puts the cursor in the link. It does not open the link.
- **Block controls:** "+" and a handle show at the left of the block under the pointer, or
  of the block that has the focus. On a touch screen, they show for the block that has
  the focus. A narrow page has no space at the left, so they show above the block there.
  They must not move the text.
- **"+":** it adds a text block below and puts the cursor in it.
- **Handle:** the couple drags it to move the block. A click opens a menu with "Move up",
  "Move down" and "Remove". "Remove" asks first if the block has content.
- **Empty text block:** it shows the grey hint "Write something…".
- **Empty page:** it shows the hint "Write something…". A click on the hint adds a text block.
- **Page title:** the couple edits it on the page, with the same rules as the name field
  now. Home has no title. The navigation shows the new title at once.
- **A block that the builder cannot read:** it shows "This block cannot be edited here.
  Guests do not see it." The couple can move or remove it.
- **Password page:** the couple edits its blocks in the same way. The password form stays
  and does nothing.
- **Navigation:** a click on a page link opens that page for edits, as now.
- **Keyboard and screen reader:** each control has a name, and the couple can use all of
  them from the keyboard. The move announcements stay.

### The page and the panel

- The panel keeps its three tabs. "Pages" has the page list, the link field of the
  selected page, "Remove page" and the notes about the password page. The block forms,
  "Add text" and the page name field go away.
- A "Preview" switch above the page hides all the edit controls and hints. The page is
  then the same as the guest page, and the text is not editable.
- The widths are phone, tablet and desktop. "Desktop" uses the space that is available,
  with no scale. It is the default. The couple can edit in all of them.
- On a narrow screen, the switch "Edit / Preview" becomes "Page / Panel", and "Page" is
  the default. The page uses "Desktop" there, and the width control does not show.
- The couple can edit the page on all three tabs. Thus the bar with "Publish", the save
  status and the alerts also shows on the "Settings" tab. The settings keep their own save
  buttons.
- Autosave, "Publish", the save status and the alerts do not change. After a conflict, the
  page is not editable until the couple loads the latest version.

### How the parts work together

- The builder keeps the document, as now. The save code does not change.
- The framed page sends each edit to the builder: new block content, add, move, remove and
  page title. The builder applies it and sends the document back.
- While a block is open, its text editor owns the text. A document that comes back must
  not move the cursor or replace newer text. "Load the latest version" does replace it.
- The two sides accept a message only from each other, on the same origin, as now. The
  builder checks the shape of each edit before it applies it.
- The page with the edit controls and the guest page use the same `SitePage`, `GatePage`
  and block styles. A block with text must look the same in the two, with the same space
  around it. An empty block shows only on the edit page, so it moves the blocks below it.
  The edit page starts at the top when it has a block. The "Preview" switch shows the true
  guest layout. For example, the
  editor puts a paragraph in each list item and the guest page does not, so the styles
  must remove that difference.
- Each block type has two parts. The guest component stays in `packages/blocks`. The
  on-page editor is in `apps/app` and is selected by the block type. The controls, the
  drag and the focus are shared, and they know nothing about text.
- The text editor library stays out of `packages/blocks` and `apps/sites`.

## Calls that the product owner can change

These are proposals. The product owner did not ask for them.

- Two heading levels, "Heading" and "Subheading".
- The shortcuts such as "# ".
- "Desktop" without a scale, as the default width.
- The "Preview" switch above the page.
- The button on an empty page.
- The page is editable on all three tabs, and the "Publish" bar always shows.

## Left to the builder

- The message format, and the names of files and functions.
- The icons, the spacing and the look of the toolbar and the controls.
- The position of the toolbar near the edges of the page.
- The order of the work and the tests.
