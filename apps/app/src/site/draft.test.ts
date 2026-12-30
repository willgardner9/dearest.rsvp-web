import { textBlock, type SiteBlock, type SiteDocument } from "@dearest/blocks";
import { describe, expect, it } from "vite-plus/test";
import {
  addTextBlock,
  applyPageEdit,
  hasUnpublishedChanges,
  isEmptyBlock,
  moveBlock,
  removeBlock,
  updateBlockContent,
  type PageEdit,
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
  // Each page has two blocks or more.
  it.each([
    ["gate", 0, "g", "h"],
    ["home", 1, "a", "c"],
    ["travel", 2, "t", "u"],
  ])("edits_change_only_one_page: %s", (pageId, index, id, overId) => {
    const makeInput = () => {
      const document = makeDocument();
      document.pages[0].blocks.push({ id: "h", type: "text", content: {} });
      document.pages[2].blocks.push({ id: "u", type: "text", content: {} });
      return document;
    };
    const edits: ((document: SiteDocument) => SiteDocument)[] = [
      (document) => addTextBlock(document, pageId, "d"),
      (document) => updateBlockContent(document, pageId, id, { heading: "new" }),
      (document) => removeBlock(document, pageId, id),
      (document) => moveBlock(document, pageId, id, overId),
    ];
    for (const edit of edits) {
      const input = makeInput();
      const output = edit(input);
      expect(input).toEqual(makeInput());
      expect(output).not.toEqual(input);
      // Put the old blocks back. Then all the other data must be equal.
      const restored = {
        ...output,
        pages: output.pages.map((page) =>
          page.id === pageId ? { ...page, blocks: input.pages[index].blocks } : page,
        ),
      };
      expect(restored).toEqual(input);
    }
  });

  // Only the first gate page is in use. Guests cannot open a page with a link that is not valid.
  it.each(["second-gate", "hidden", "x"])("edits_refuse_the_page: %s", (pageId) => {
    const input = makeDocument();
    const blocks = [
      { id: "g", type: "text", content: {} },
      { id: "h", type: "text", content: {} },
    ];
    input.pages.push(
      { id: "second-gate", kind: "gate", slug: "gate-2", title: "Gate", blocks, note: "" },
      { id: "hidden", kind: "page", slug: "Not Valid", title: "Hidden", blocks, note: "" },
    );
    expect(addTextBlock(input, pageId, "d")).toBe(input);
    expect(updateBlockContent(input, pageId, "g", { heading: "b" })).toBe(input);
    expect(removeBlock(input, pageId, "g")).toBe(input);
    expect(moveBlock(input, pageId, "g", "h")).toBe(input);
  });

  it("add_text_block", () => {
    const output = addTextBlock(makeDocument(), "home", "d");
    expect(ids(output)).toEqual(["a", "b", "c", "d"]);
    expect(homeBlocks(output)[3]).toEqual({ id: "d", type: "text", content: textBlock.defaults });
  });

  it("a_new_block_does_not_share_the_defaults", () => {
    const before = structuredClone(textBlock.defaults);
    const output = addTextBlock(makeDocument(), "home", "d");
    const content = homeBlocks(output)[3].content as typeof textBlock.defaults;
    content.body.content.push({ type: "paragraph", content: [] });
    expect(textBlock.defaults).toEqual(before);
  });

  it("update_keeps_unknown_content_fields", () => {
    const output = updateBlockContent(makeDocument(), "home", "a", { heading: "b" });
    expect(homeBlocks(output)[0]).toEqual({
      ...first,
      content: { heading: "b", align: "center" },
    });
  });

  it("update_replaces_content_that_is_not_an_object", () => {
    for (const content of [undefined, null, "text", 3, ["x"]]) {
      const input = makeDocument([{ id: "a", type: "text", content }]);
      const output = updateBlockContent(input, "home", "a", { heading: "b" });
      expect(homeBlocks(output)[0].content).toEqual({ heading: "b" });
    }
  });

  it("remove_block", () => {
    expect(ids(removeBlock(makeDocument(), "home", "b"))).toEqual(["a", "c"]);
  });

  it("move_block", () => {
    expect(ids(moveBlock(makeDocument(), "home", "a", "c"))).toEqual(["b", "c", "a"]);
    expect(ids(moveBlock(makeDocument(), "home", "c", "a"))).toEqual(["c", "a", "b"]);
    expect(ids(moveBlock(makeDocument(), "home", "b", "b"))).toEqual(["a", "b", "c"]);
  });

  it("unknown_id_gives_the_same_document", () => {
    const input = makeDocument();
    expect(updateBlockContent(input, "home", "x", { heading: "b" })).toBe(input);
    expect(removeBlock(input, "home", "x")).toBe(input);
    expect(moveBlock(input, "home", "x", "a")).toBe(input);
    expect(moveBlock(input, "home", "a", "x")).toBe(input);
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

describe("isEmptyBlock", () => {
  const body = {
    type: "doc",
    content: [{ type: "paragraph", content: [{ type: "text", text: "a" }] }],
  };

  it("is_true_only_for_a_block_with_no_text", () => {
    expect(isEmptyBlock({ id: "a", type: "text", content: {} })).toBe(true);
    expect(isEmptyBlock({ id: "a", type: "text", content: { body } })).toBe(false);
    // A block that the builder cannot read can have content.
    expect(isEmptyBlock({ id: "a", type: "photo", content: {} })).toBe(false);
  });
});

describe("page edits", () => {
  it("adds_a_block_after_a_block", () => {
    expect(ids(addTextBlock(makeDocument(), "home", "d", "a"))).toEqual(["a", "d", "b", "c"]);
    expect(ids(addTextBlock(makeDocument(), "home", "d"))).toEqual(["a", "b", "c", "d"]);
    // The other block can be gone. The new block must not be lost.
    expect(ids(addTextBlock(makeDocument(), "home", "d", "x"))).toEqual(["a", "b", "c", "d"]);
  });

  it("applies_each_kind_of_edit", () => {
    const input = makeDocument();
    const apply = (edit: PageEdit) => applyPageEdit(input, edit);

    expect(ids(apply({ kind: "add", pageId: "home", id: "d", afterId: "b" }))).toEqual([
      "a",
      "b",
      "d",
      "c",
    ]);
    expect(ids(apply({ kind: "move", pageId: "home", id: "a", overId: "c" }))).toEqual([
      "b",
      "c",
      "a",
    ]);
    expect(ids(apply({ kind: "remove", pageId: "home", id: "b" }))).toEqual(["a", "c"]);
    expect(apply({ kind: "title", pageId: "travel", title: "Stay" }).pages[2].title).toBe("Stay");
    const changed = apply({ kind: "content", pageId: "home", id: "a", changes: { body: 1 } });
    expect(homeBlocks(changed)[0].content).toEqual({ ...first.content, body: 1 });
  });

  it.each<PageEdit>([
    { kind: "content", pageId: "home", id: "x", changes: {} },
    { kind: "content", pageId: "x", id: "a", changes: {} },
    { kind: "move", pageId: "home", id: "a", overId: "x" },
    { kind: "remove", pageId: "home", id: "x" },
    { kind: "title", pageId: "home", title: "New" },
    { kind: "title", pageId: "travel", title: " " },
  ])("ignores_an_edit_with_no_target: %j", (edit) => {
    const input = makeDocument();
    expect(applyPageEdit(input, edit)).toBe(input);
  });
});
