# Pages: design (guest sites slice 4)

Date: 2026-12-28
Status: the product owner reviewed the outline on 2026-12-28 and made four changes
Parent design: [Guest sites](2026-11-26-guest-sites-design.md), "Site document" and slice 4

## Intent

A couple puts travel, schedule and gifts on separate pages. Guests find each page
through the navigation, and each page has its own link.

## Goals

- The couple can add, rename, remove and reorder pages.
- The editor shows the pages as files in a folder.
- Guests get navigation and one link for each page.
- The preview shows the page that the couple edits.

## Non-goals

- No API change. The API checks only the size and the version of a document.
- No hidden pages. "Publish" publishes all pages together.
- No folders in folders, and no redirect from an old page link.
- The gate page does not show in the editor. Slice 6 adds it.

## Anti-goals

- A guest sees the gate page or its title.
- A guest page ships JavaScript.
- A site with one page looks different after this change.
- An edit in the editor makes a page that guests cannot open.

## Approaches

| Approach                                    | Result                                                                             |
| ------------------------------------------- | ---------------------------------------------------------------------------------- |
| One editor, with the selected page as state | **Picked.** One draft, one save queue and one preview serve all pages.             |
| One route of the builder for each page      | Rejected. Each page change passes the leave check, and it loads the preview again. |
| Phone menu with `<details>`, no JavaScript  | **Picked.** It works in all browsers and keeps the 0 KB target.                    |
| Phone menu with client JavaScript           | Rejected. It breaks the 0 KB target.                                               |

## Decisions of the product owner

1. The couple cannot rename Home.
2. The UI text says "link", not "address".
3. The page list looks like a folder structure.
4. The navigation is a menu on a phone.

## Design

### Guest site

- A page has the link `/to/<site>/<page>`. Home stays at `/to/<site>`.
- An unknown page, the gate page and each page of a locked site give the same 404 page.
- Capital letters in a link redirect to the lower case link.
- A site with one page shows no navigation. Its HTML does not change.
- A site with more pages has a header: the names, then the navigation. The current page
  has a mark. On Home, the names are the `h1`. On other pages, the names link to Home,
  and the page name is the `h1`.
- Below 640 px, a "Menu" button opens the list of pages. From 640 px, the links are in a row.
- The browser title is `Alex & Sam` on Home and `Travel – Alex & Sam` on other pages.

### Editor

```
┌─────────────────────────────┐
│ 📂 Alex & Sam               │
│  ├─ 🏠 Home                 │
│  ├─ 📄 Travel           ⠿   │   selected
│  ├─ 📄 Gifts            ⠿   │
│  └─ + Add page              │
└─────────────────────────────┘

Travel
  Page name  [Travel        ]
  Page link  [travel        ]
             dearest.rsvp/to/alex-and-sam/travel
             Links you already sent to this page will stop working.
  (text blocks)
  [+ Add text]                        [Remove page]
```

- The folder is above the selected page, on all screen sizes.
- **Home** is always first. It has no name field, no link field, no handle and no
  "Remove page".
- **Add page** opens a name field in the folder. Enter adds the page at the end and
  selects it. Escape closes the field.
- **Page link:** the editor makes it from the name. If a different page has the link, the
  editor adds `-2`, `-3` and so on. A name without letters a to z or numbers gives `page`.
- **Rename:** a new name does not change the link.
- **Bad values:** an empty name, a bad link or a used link shows an error. The draft keeps
  the last good value.
- **Remove:** the editor asks for confirmation if the page has blocks. Then it selects Home.
- **Order:** the couple drags a page, or uses the keyboard on the handle.

### Preview

The preview shows the selected page. A click on a page in the preview navigation selects
that page in the editor. Other links continue to open a new tab.

### Text

The words "Website address" and "Save address" change to "Website link" and "Save link".
The related errors and the 404 page also say "link".

## Left to the builder

Names of files and functions, icons, and the small details of the style.
