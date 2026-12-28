import { describe, expect, it } from "vite-plus/test";
import { homePage, parseDocument, type SiteDocument } from "./document";
import { parseBlock } from "./registry";

const gate = { id: "p1", kind: "gate", slug: "_gate", title: "Welcome", blocks: [] };
const home = { id: "p2", kind: "page", slug: "", title: "Home", blocks: [] };
// The same shape as `default_document()` in the API.
const defaultDocument = {
  schemaVersion: 1,
  theme: { preset: "classic", overrides: {} },
  pages: [gate, home],
};

describe("parseDocument", () => {
  it("parses_the_default_document", () => {
    expect(parseDocument(defaultDocument)).toStrictEqual(defaultDocument);
  });

  it("keeps_unknown_fields", () => {
    const input = {
      ...defaultDocument,
      extra: 1,
      pages: [
        {
          ...home,
          extra: 2,
          blocks: [{ id: "b1", type: "photo", content: { a: 1 }, extra: 3 }],
        },
      ],
    };

    expect(parseDocument(input)).toStrictEqual(input);
  });

  it("accepts_a_block_without_content", () => {
    const bare = { id: "b1", type: "text" };
    const other = { id: "b2", type: "text", content: { heading: "Travel" } };
    const input = { ...defaultDocument, pages: [gate, { ...home, blocks: [bare, other] }] };

    const output = parseDocument(input);

    expect(output).toStrictEqual(input);
    expect(parseBlock(output!.pages[1].blocks[0])).toBeNull();
  });

  it.each([
    ["null", null],
    ["a different version", { ...defaultDocument, schemaVersion: 2 }],
    ["no pages", { schemaVersion: 1 }],
    ["a page without blocks", { schemaVersion: 1, pages: [{ ...home, blocks: undefined }] }],
    [
      "a block without an id",
      { schemaVersion: 1, pages: [{ ...home, blocks: [{ type: "text", content: {} }] }] },
    ],
  ])("rejects_a_bad_shape: %s", (_name, input) => {
    expect(parseDocument(input)).toBeNull();
  });
});

describe("homePage", () => {
  const document = (...pages: SiteDocument["pages"]): SiteDocument => ({
    schemaVersion: 1,
    pages,
  });

  it("home_page_is_the_page_with_the_empty_slug", () => {
    expect(homePage(document(gate, home))).toBe(home);
    expect(homePage(document(home, gate))).toBe(home);
    expect(homePage(document(gate))).toBeUndefined();
  });
});
