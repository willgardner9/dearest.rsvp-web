import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";
import type { SiteDocument, SitePageData } from "./document";
import { SitePage } from "./SitePage";

const text = (id: string, heading: string) => ({ id, type: "text", content: { heading } });

function render(blocks: SitePageData["blocks"] | undefined) {
  const page = blocks && { id: "p1", kind: "home", slug: "", title: "Home", blocks };
  const document: SiteDocument = { schemaVersion: 1, pages: page ? [page] : [] };
  return renderToStaticMarkup(<SitePage name="Alex & Sam" document={document} page={page} />);
}

const headings = (html: string) =>
  [...html.matchAll(/<h2[^>]*>(.*?)<\/h2>/g)].map((match) => match[1]);

describe("SitePage", () => {
  it("shows_the_name_in_the_h1", () => {
    const html = render([]);

    expect(html).toMatch(/^<div[^>]*><main[^>]*><h1[^>]*>Alex &amp; Sam<\/h1><\/main><\/div>$/);
  });

  it("shows_the_blocks_in_the_document_order", () => {
    const html = render([text("b2", "Travel"), text("b1", "Gifts")]);

    expect(headings(html)).toEqual(["Travel", "Gifts"]);
  });

  it("skips_a_block_that_does_not_parse", () => {
    const bad = { id: "b1", type: "photo", content: { heading: "Hidden" } };

    const html = render([bad, text("b2", "Travel")]);

    expect(html).not.toContain("Hidden");
    expect(headings(html)).toEqual(["Travel"]);
  });

  it("shows_only_the_name_with_no_page", () => {
    const html = render(undefined);

    expect(html).toMatch(/^<div[^>]*><main[^>]*><h1[^>]*>Alex &amp; Sam<\/h1><\/main><\/div>$/);
  });
});
