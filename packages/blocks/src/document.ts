import * as v from "valibot";

export type SiteBlock = { id: string; type: string; content: unknown };
export type SitePageData = {
  id: string;
  kind: string;
  slug: string;
  title: string;
  blocks: SiteBlock[];
};
// `theme` can be any value. `readTheme` checks it.
export type SiteDocument = { schemaVersion: 1; theme?: unknown; pages: SitePageData[] };

// Each object is loose. The builder saves the document again, so unknown fields must stay.
// The content of a block stays as it is. `parseBlock` checks it.
// A block can have no content. One bad block must not make the document fail.
const blockSchema = v.looseObject({
  id: v.string(),
  type: v.string(),
  content: v.optional(v.unknown()),
});

const pageSchema = v.looseObject({
  id: v.string(),
  kind: v.string(),
  slug: v.string(),
  title: v.string(),
  blocks: v.array(blockSchema),
});

const documentSchema = v.looseObject({
  schemaVersion: v.literal(1),
  pages: v.array(pageSchema),
});

/** Give `null` if the value does not have the shape of a site document. */
export function parseDocument(raw: unknown): SiteDocument | null {
  const result = v.safeParse(documentSchema, raw);
  // The type of `content` is `unknown`, so a block without it is also a `SiteBlock`.
  return result.success ? (result.output as SiteDocument) : null;
}

const PAGE_SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Tell if the text is a valid page slug. Home has the slug `""`, which is not in this rule. */
export function isPageSlug(text: string): boolean {
  return text.length <= 63 && PAGE_SLUG.test(text);
}

/**
 * The pages that guests can open, in navigation order. Home is first.
 * WARNING: A gate page must never be in this list.
 */
export function sitePages(document: SiteDocument): SitePageData[] {
  const bySlug = new Map<string, SitePageData>();
  for (const page of document.pages) {
    if (page.kind === "gate" || (page.slug !== "" && !isPageSlug(page.slug))) continue;
    // The first page with a slug wins.
    if (!bySlug.has(page.slug)) bySlug.set(page.slug, page);
  }
  return [...bySlug.values()].sort((a, b) => Number(b.slug === "") - Number(a.slug === ""));
}

export function findPage(document: SiteDocument, slug: string): SitePageData | undefined {
  return sitePages(document).find((page) => page.slug === slug);
}

/** The page with the RSVP form. The first one wins. Home cannot be this page. */
export function rsvpPage(document: SiteDocument): SitePageData | undefined {
  return sitePages(document).find((page) => page.kind === "rsvp" && page.slug !== "");
}

/** The page that a visitor without the password sees. The first gate page wins. */
export function gatePage(document: SiteDocument): SitePageData | undefined {
  return document.pages.find((page) => page.kind === "gate");
}
