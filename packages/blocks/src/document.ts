import * as v from "valibot";

export type SiteBlock = { id: string; type: string; content: unknown };
export type SitePageData = {
  id: string;
  kind: string;
  slug: string;
  title: string;
  blocks: SiteBlock[];
};
export type SiteDocument = { schemaVersion: 1; pages: SitePageData[] };

// Each object is loose. The builder saves the document again, so unknown fields must stay.
// The content of a block stays as it is. `parseBlock` checks it.
const blockSchema = v.looseObject({ id: v.string(), type: v.string(), content: v.unknown() });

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
  return result.success ? result.output : null;
}

export function homePage(document: SiteDocument): SitePageData | undefined {
  return document.pages.find((page) => page.slug === "");
}
