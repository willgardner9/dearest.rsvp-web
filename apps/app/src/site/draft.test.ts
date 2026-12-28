import { textBlock, type SiteBlock, type SiteDocument } from "@dearest/blocks";
import { describe, expect, it } from "vite-plus/test";
import {
  addTextBlock,
  hasUnpublishedChanges,
  moveBlock,
  removeBlock,
  updateBlockContent,
} from "./draft";

const first = { id: "a", type: "text", content: { heading: "a", align: "center" }, extra: 1 };
const middle = { id: "b", type: "map", content: { place: "hall" } };
const last = { id: "c", type: "text", content: { heading: "c" } };

// The fields `theme`, `extra` and `note` are not in the type, but the builder must keep them.
function makeDocument(blocks: SiteBlock[] = [first, middle, last]) {
  const page = (id: string, kind: string, slug: string, pageBlocks: SiteBlock[]) => ({
    id,
    kind,
    slug,
    title: id,
    blocks: pageBlocks,
    note: `note of ${id}`,
  });
  return {
    schemaVersion: 1 as const,
    theme: { font: "serif" },
    pages: [
      page("gate", "gate", "gate", [{ id: "g", type: "text", content: {} }]),
      page("home", "page", "", blocks),
      page("travel", "page", "travel", [{ id: "t", type: "text", content: {} }]),
    ],
  };
}

const homeBlocks = (document: SiteDocument) => document.pages[1].blocks;
const ids = (document: SiteDocument) => homeBlocks(document).map((block) => block.id);

describe("draft", () => {
  it("edits_change_only_the_home_page", () => {
    const edits: ((document: SiteDocument) => SiteDocument)[] = [
      (document) => addTextBlock(document, "d"),
      (document) => updateBlockContent(document, "a", { heading: "new" }),
      (document) => removeBlock(document, "a"),
      (document) => moveBlock(document, "a", "c"),
    ];
    for (const edit of edits) {
      const input = makeDocument();
      const output = edit(input);
      expect(input).toEqual(makeDocument());
      expect(output).not.toEqual(input);
      // Put the old home blocks back. Then all the other data must be equal.
      const restored = {
        ...output,
        pages: output.pages.map((page) =>
          page.slug === "" ? { ...page, blocks: homeBlocks(input) } : page,
        ),
      };
      expect(restored).toEqual(input);
    }
  });

  it("add_text_block", () => {
    const output = addTextBlock(makeDocument(), "d");
    expect(ids(output)).toEqual(["a", "b", "c", "d"]);
    expect(homeBlocks(output)[3]).toEqual({ id: "d", type: "text", content: textBlock.defaults });
  });

  it("a_new_block_does_not_share_the_defaults", () => {
    const before = structuredClone(textBlock.defaults);
    const output = addTextBlock(makeDocument(), "d");
    const content = homeBlocks(output)[3].content as typeof textBlock.defaults;
    content.heading = "changed";
    content.body.content.push({ type: "paragraph", content: [] });
    expect(textBlock.defaults).toEqual(before);
  });

  it("update_keeps_unknown_content_fields", () => {
    const output = updateBlockContent(makeDocument(), "a", { heading: "b" });
    expect(homeBlocks(output)[0]).toEqual({
      ...first,
      content: { heading: "b", align: "center" },
    });
  });

  it("update_replaces_content_that_is_not_an_object", () => {
    for (const content of [undefined, null, "text", 3, ["x"]]) {
      const input = makeDocument([{ id: "a", type: "text", content }]);
      const output = updateBlockContent(input, "a", { heading: "b" });
      expect(homeBlocks(output)[0].content).toEqual({ heading: "b" });
    }
  });

  it("remove_block", () => {
    expect(ids(removeBlock(makeDocument(), "b"))).toEqual(["a", "c"]);
  });

  it("move_block", () => {
    expect(ids(moveBlock(makeDocument(), "a", "c"))).toEqual(["b", "c", "a"]);
    expect(ids(moveBlock(makeDocument(), "c", "a"))).toEqual(["c", "a", "b"]);
    expect(ids(moveBlock(makeDocument(), "b", "b"))).toEqual(["a", "b", "c"]);
  });

  it("unknown_id_gives_the_same_document", () => {
    const input = makeDocument();
    expect(updateBlockContent(input, "x", { heading: "b" })).toBe(input);
    expect(removeBlock(input, "x")).toBe(input);
    expect(moveBlock(input, "x", "a")).toBe(input);
    expect(moveBlock(input, "a", "x")).toBe(input);
  });

  it("has_unpublished_changes", () => {
    const early = "2026-11-27T09:00:00.000001Z";
    const late = "2026-11-28T09:00:00Z";
    expect(hasUnpublishedChanges({ updated_at: early, published_at: null })).toBe(true);
    expect(hasUnpublishedChanges({ updated_at: late, published_at: early })).toBe(true);
    expect(hasUnpublishedChanges({ updated_at: early, published_at: early })).toBe(false);
    expect(hasUnpublishedChanges({ updated_at: early, published_at: late })).toBe(false);
  });
});
