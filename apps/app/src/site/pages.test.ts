import type { SiteDocument } from "@dearest/blocks";
import { describe, expect, it } from "vite-plus/test";
import {
  addPage,
  addRsvpPage,
  movePage,
  pageSlugError,
  removePage,
  renamePage,
  setPageSlug,
} from "./pages";

// The fields `theme` and `note` are not in the type, but the builder must keep them.
function makeDocument() {
  const page = (id: string, kind: string, slug: string) => ({
    id,
    kind,
    slug,
    title: id,
    blocks: [{ id: `block of ${id}`, type: "text", content: {} }],
    note: `note of ${id}`,
  });
  return {
    schemaVersion: 1 as const,
    theme: { font: "serif" },
    pages: [
      page("gate", "gate", "_gate"),
      page("home", "page", ""),
      page("travel", "page", "travel"),
      page("gifts", "page", "gifts"),
    ],
  };
}

const added = (document: SiteDocument, title: string) =>
  addPage(document, "new", title).pages.at(-1)!;

const ids = (document: SiteDocument) => document.pages.map((page) => page.id);

describe("addPage", () => {
  it.each([
    ["Travel & Stay", "travel-and-stay"],
    ["Travel", "travel-2"],
    ["旅行", "page"],
    ["  Q&A  ", "q-and-a"],
    ["a".repeat(80), "a".repeat(63)],
  ])("add_page_makes_the_link: %s", (title, slug) => {
    expect(added(makeDocument(), title)).toEqual({
      id: "new",
      kind: "page",
      slug,
      title: title.trim(),
      blocks: [],
    });
  });

  it("add_page_keeps_the_other_data", () => {
    const output = addPage(makeDocument(), "new", "Trip");
    expect({ ...output, pages: output.pages.slice(0, -1) }).toEqual(makeDocument());
  });

  it("add_page_uses_the_next_free_number", () => {
    const document = addPage(makeDocument(), "t2", "Travel");
    expect(added(document, "Travel").slug).toBe("travel-3");
  });

  it("a_long_link_with_a_number_stays_valid", () => {
    const document = addPage(makeDocument(), "long", "a".repeat(80));
    expect(added(document, "a".repeat(80)).slug).toBe(`${"a".repeat(61)}-2`);
  });

  it("a_cut_link_does_not_get_two_hyphens", () => {
    const title = `${"a".repeat(60)} bc`;
    const document = addPage(makeDocument(), "long", title);
    expect(added(document, title).slug).toBe(`${"a".repeat(60)}-2`);
  });

  it("an_empty_name_gives_the_same_document", () => {
    const input = makeDocument();
    expect(addPage(input, "new", "  ")).toBe(input);
  });
});

describe("addRsvpPage", () => {
  const rsvp = { id: "new", kind: "rsvp", slug: "rsvp", title: "RSVP", blocks: [] };

  it("adds_the_rsvp_page_at_the_end", () => {
    const document = makeDocument();

    const next = addRsvpPage(document, "new");

    expect(next.pages).toEqual([...document.pages, rsvp]);
  });

  it("does_not_use_a_link_that_is_in_use", () => {
    const document = addPage(makeDocument(), "p", "RSVP");

    expect(addRsvpPage(document, "new").pages.at(-1)).toEqual({ ...rsvp, slug: "rsvp-2" });
  });

  it("gives_the_same_document_with_an_rsvp_page", () => {
    const document = addRsvpPage(makeDocument(), "new");

    expect(addRsvpPage(document, "other")).toBe(document);
  });
});

describe("pageSlugError", () => {
  it.each([
    ["travel", null], // its own link
    ["trip", null],
    ["gifts", "Another page uses this link. Choose a different one."],
    ["", "Enter a page link."],
    ["a".repeat(64), "Use 63 characters or less."],
    ["my trip", "Use letters a to z, numbers and single hyphens."],
  ])("page_slug_error: %j", (slug, error) => {
    expect(pageSlugError(makeDocument(), "travel", slug)).toBe(error);
  });

  it("a_link_of_a_gate_page_is_in_use", () => {
    const input = makeDocument();
    input.pages[0].slug = "secret";
    expect(pageSlugError(input, "travel", "secret")).toBe(
      "Another page uses this link. Choose a different one.",
    );
  });
});

describe("edits of one page", () => {
  it("rename_keeps_the_link_and_the_other_data", () => {
    const output = renamePage(makeDocument(), "travel", "  Trip  ");
    const expected = makeDocument();
    expected.pages[2].title = "Trip";
    expect(output).toEqual(expected);
  });

  it("set_page_slug", () => {
    const output = setPageSlug(makeDocument(), "travel", "trip");
    const expected = makeDocument();
    expected.pages[2].slug = "trip";
    expect(output).toEqual(expected);
  });

  it("remove_page", () => {
    expect(ids(removePage(makeDocument(), "travel"))).toEqual(["gate", "home", "gifts"]);
  });

  it("move_page", () => {
    const input = addPage(makeDocument(), "faq", "FAQ");
    expect(ids(movePage(input, "travel", "faq"))).toEqual([
      "gate",
      "home",
      "gifts",
      "faq",
      "travel",
    ]);
    expect(ids(movePage(input, "faq", "travel"))).toEqual([
      "gate",
      "home",
      "faq",
      "travel",
      "gifts",
    ]);
  });

  it("edits_do_not_change_the_input", () => {
    const input = makeDocument();
    addPage(input, "new", "Trip");
    renamePage(input, "travel", "Trip");
    setPageSlug(input, "travel", "trip");
    removePage(input, "travel");
    movePage(input, "travel", "gifts");
    expect(input).toEqual(makeDocument());
  });

  it("an_edit_with_no_effect_gives_the_same_document", () => {
    const input = makeDocument();
    expect(renamePage(input, "travel", " ")).toBe(input);
    expect(renamePage(input, "travel", "travel")).toBe(input);
    expect(setPageSlug(input, "travel", "travel")).toBe(input);
    expect(setPageSlug(input, "travel", "gifts")).toBe(input);
    expect(setPageSlug(input, "travel", "my trip")).toBe(input);
    expect(movePage(input, "travel", "travel")).toBe(input);
  });

  it.each(["home", "gate", "x"])("edits_refuse_the_page: %s", (id) => {
    const input = makeDocument();
    expect(renamePage(input, id, "Trip")).toBe(input);
    expect(setPageSlug(input, id, "trip")).toBe(input);
    expect(removePage(input, id)).toBe(input);
    expect(movePage(input, id, "travel")).toBe(input);
    expect(movePage(input, "travel", id)).toBe(input);
  });
});
