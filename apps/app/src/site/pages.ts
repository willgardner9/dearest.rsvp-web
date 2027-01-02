import {
  isPageSlug,
  rsvpPage,
  sitePages,
  type SiteDocument,
  type SitePageData,
} from "@dearest/blocks";
import { slugFromText } from "../slug";

// Each edit copies each object that it changes, so all the fields that the builder does
// not know stay in the document. If an edit has no effect, it gives the same document.
// WARNING: No edit can change Home or a gate page.

const MAX_LENGTH = 63;

export const PAGE_NAME_ERROR = "Enter a page name.";

// Gives the page that the couple can edit: a page that guests can open, but not Home.
function editablePage(document: SiteDocument, id: string): SitePageData | undefined {
  return sitePages(document).find((page) => page.id === id && page.slug !== "");
}

// A gate page also uses its link.
function isInUse(document: SiteDocument, slug: string, id?: string): boolean {
  return document.pages.some((page) => page.id !== id && page.slug === slug);
}

// Makes a link that no page uses, for example "travel" or "travel-2".
function freeSlug(document: SiteDocument, title: string): string {
  // A name without letters a to z or numbers gives no text.
  const base = slugFromText(title) || "page";
  let slug = base;
  for (let number = 2; isInUse(document, slug); number++) {
    const suffix = `-${number}`;
    // The cut can end at a hyphen. Remove it, or the link has two hyphens.
    slug = base.slice(0, MAX_LENGTH - suffix.length).replace(/-+$/, "") + suffix;
  }
  return slug;
}

function changePage(
  document: SiteDocument,
  id: string,
  changes: { title?: string; slug?: string },
): SiteDocument {
  const target = editablePage(document, id);
  if (!target) return document;
  const changed = { ...target, ...changes };
  if (changed.title === target.title && changed.slug === target.slug) return document;
  return {
    ...document,
    pages: document.pages.map((page) => (page === target ? changed : page)),
  };
}

export function addPage(document: SiteDocument, id: string, title: string): SiteDocument {
  const name = title.trim();
  if (!name) return document;
  const page = { id, kind: "page", slug: freeSlug(document, name), title: name, blocks: [] };
  return { ...document, pages: [...document.pages, page] };
}

// A website has one RSVP page at most.
export function addRsvpPage(document: SiteDocument, id: string): SiteDocument {
  if (rsvpPage(document)) return document;
  const title = "RSVP";
  const page = { id, kind: "rsvp", slug: freeSlug(document, title), title, blocks: [] };
  return { ...document, pages: [...document.pages, page] };
}

// A new name does not change the link, because guests can have the old link.
export function renamePage(document: SiteDocument, id: string, title: string): SiteDocument {
  const name = title.trim();
  return name ? changePage(document, id, { title: name }) : document;
}

// Gives the rule that the page link breaks, or null for a valid link.
export function pageSlugError(document: SiteDocument, id: string, slug: string): string | null {
  if (!slug) return "Enter a page link.";
  if (slug.length > MAX_LENGTH) return `Use ${MAX_LENGTH} characters or less.`;
  if (!isPageSlug(slug)) return "Use letters a to z, numbers and single hyphens.";
  if (isInUse(document, slug, id)) return "Another page uses this link. Choose a different one.";
  return null;
}

export function setPageSlug(document: SiteDocument, id: string, slug: string): SiteDocument {
  return pageSlugError(document, id, slug) ? document : changePage(document, id, { slug });
}

export function removePage(document: SiteDocument, id: string): SiteDocument {
  const target = editablePage(document, id);
  if (!target) return document;
  return { ...document, pages: document.pages.filter((page) => page !== target) };
}

// Moves the page `id` to the position of the page `overId`.
export function movePage(document: SiteDocument, id: string, overId: string): SiteDocument {
  const page = editablePage(document, id);
  const over = editablePage(document, overId);
  if (!page || !over || page === over) return document;
  const from = document.pages.indexOf(page);
  const to = document.pages.indexOf(over);
  const pages = [...document.pages];
  pages.splice(to, 0, ...pages.splice(from, 1));
  return { ...document, pages };
}
