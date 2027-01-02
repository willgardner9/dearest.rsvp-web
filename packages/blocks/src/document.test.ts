import { describe, expect, it } from "vite-plus/test";
import {
  findPage,
  gatePage,
  isPageSlug,
  parseDocument,
  rsvpPage,
  sitePages,
  type SiteDocument,
} from "./document";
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

  it("keeps_a_bad_theme", () => {
    expect(parseDocument({ ...defaultDocument, theme: "bad" })?.theme).toBe("bad");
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

describe("sitePages", () => {
  const page = (id: string, slug: string, kind = "page") => ({
    id,
    kind,
    slug,
    title: id,
    blocks: [],
  });
  const documentOf = (...pages: SiteDocument["pages"]): SiteDocument => ({
    schemaVersion: 1,
    pages,
  });
  const ids = (document: SiteDocument) => sitePages(document).map(({ id }) => id);

  it("site_pages_puts_home_first_and_keeps_the_order", () => {
    expect(ids(documentOf(page("b", "b"), page("home", ""), page("a", "a")))).toEqual([
      "home",
      "b",
      "a",
    ]);
  });

  it("site_pages_leaves_out_pages_that_guests_cannot_open", () => {
    const document = documentOf(
      page("gate", "_gate", "gate"),
      page("open-gate", "welcome", "gate"),
      page("empty-gate", "", "gate"),
      page("home", ""),
      page("bad", "Bad Slug"),
      page("first", "travel"),
      page("second", "travel"),
    );

    expect(ids(document)).toEqual(["home", "first"]);
  });

  it("find_page_does_not_find_the_gate_page", () => {
    const home = page("home", "");
    const document = documentOf(page("gate", "welcome", "gate"), home);

    expect(findPage(document, "")).toBe(home);
    expect(findPage(document, "welcome")).toBeUndefined();
  });

  it.each([
    ["a", true],
    ["travel-2", true],
    ["a".repeat(63), true],
    ["", false],
    ["a".repeat(64), false],
    ["_gate", false],
    ["Travel", false],
    ["a--b", false],
    ["-a", false],
  ])("is_page_slug: %j", (slug, expected) => expect(isPageSlug(slug)).toBe(expected));
});

describe("gatePage", () => {
  const second = { ...gate, id: "p3" };

  it("gate_page_gives_the_first_gate_page", () => {
    expect(gatePage({ schemaVersion: 1, pages: [home, gate, second] })).toBe(gate);
  });

  it("gate_page_gives_nothing_without_a_gate_page", () => {
    expect(gatePage({ schemaVersion: 1, pages: [home] })).toBeUndefined();
  });
});

describe("rsvpPage", () => {
  const rsvp = { id: "p3", kind: "rsvp", slug: "rsvp", title: "RSVP", blocks: [] };
  const second = { ...rsvp, id: "p4", slug: "reply" };

  it("rsvp_page_gives_the_first_rsvp_page", () => {
    expect(rsvpPage({ schemaVersion: 1, pages: [gate, home, rsvp, second] })).toBe(rsvp);
  });

  it("rsvp_page_ignores_home", () => {
    const first = { ...rsvp, slug: "" };

    expect(rsvpPage({ schemaVersion: 1, pages: [first] })).toBeUndefined();
    expect(rsvpPage({ schemaVersion: 1, pages: [first, second] })).toBe(second);
  });
});
