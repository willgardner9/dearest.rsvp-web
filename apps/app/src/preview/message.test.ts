import type { SiteDocument } from "@dearest/blocks";
import { describe, expect, it } from "vite-plus/test";
import type { PageEdit } from "../site/draft";
import {
  editMessage,
  hasAllEdits,
  previewMessage,
  readEditMessage,
  previewPage,
  readPreviewMessage,
  readSelectMessage,
  selectMessage,
} from "./message";

const document: SiteDocument = { schemaVersion: 1, pages: [] };

describe("readPreviewMessage", () => {
  it("reads the message that the builder sends", () => {
    const content = {
      name: "Alex & Sam",
      document,
      pageId: "home",
      mode: "edit" as const,
      received: 3,
    };
    // `postMessage` makes a structured clone of the message.
    expect(readPreviewMessage(structuredClone(previewMessage(content)))).toEqual(content);
  });

  it.each([
    null,
    undefined,
    "text",
    7,
    {},
    { type: "other", name: "Alex & Sam", document, pageId: "home", mode: "edit", received: 0 },
    { type: "dearest:preview", document, pageId: "home" },
    { type: "dearest:preview", name: 7, document, pageId: "home" },
    { type: "dearest:preview", name: "Alex & Sam", pageId: "home" },
    {
      type: "dearest:preview",
      name: "Alex & Sam",
      document: { schemaVersion: 2, pages: [] },
      pageId: "home",
    },
    { type: "dearest:preview", name: "Alex & Sam", document },
    { type: "dearest:preview", name: "Alex & Sam", document, pageId: 7 },
    { type: "dearest:preview", name: "A", document, pageId: "p", mode: "x", received: 0 },
    { type: "dearest:preview", name: "A", document, pageId: "p", received: 0 },
    { type: "dearest:preview", name: "A", document, pageId: "p", mode: "view", received: "1" },
  ])("ignores a message that is not valid: %j", (data) => {
    expect(readPreviewMessage(data)).toBeNull();
  });
});

describe("readSelectMessage", () => {
  it("reads the message that the preview sends", () => {
    expect(readSelectMessage(structuredClone(selectMessage("p1")))).toBe("p1");
  });

  it.each([
    null,
    "text",
    {},
    previewMessage({ name: "Alex & Sam", document, pageId: "p1", mode: "view", received: 0 }),
    { type: "dearest:preview-select", pageId: 7 },
  ])("ignores a message that is not valid: %j", (data) => {
    expect(readSelectMessage(data)).toBeNull();
  });
});

describe("previewPage", () => {
  const page = (id: string, slug: string, kind = "page") => ({
    id,
    kind,
    slug,
    title: id,
    blocks: [],
  });
  const home = page("home", "");
  const travel = page("travel", "travel");
  const gate = page("gate", "_gate", "gate");
  const site: SiteDocument = {
    schemaVersion: 1,
    pages: [home, travel, gate, page("second-gate", "_gate", "gate")],
  };
  const select = (pageId: string, shown = site) => previewPage({ document: shown, pageId });

  it("gives the page with the ID", () => {
    expect(select("travel")).toBe(travel);
  });

  it("gives the gate page for its ID", () => {
    expect(select("gate")).toBe(gate);
  });

  // Only the first gate page is in use.
  it.each(["unknown", "second-gate"])("gives Home for the page ID %j", (pageId) => {
    expect(select(pageId)).toBe(home);
  });

  it("gives nothing for a document with no pages", () => {
    expect(select("home", document)).toBeUndefined();
  });
});

describe("edit messages", () => {
  const edits: PageEdit[] = [
    { kind: "content", pageId: "p", id: "a", changes: { body: { type: "doc" } } },
    { kind: "add", pageId: "p", id: "a", afterId: null },
    { kind: "add", pageId: "p", id: "a", afterId: "b" },
    { kind: "move", pageId: "p", id: "a", overId: "b" },
    { kind: "remove", pageId: "p", id: "a" },
    { kind: "title", pageId: "p", title: "Stay" },
  ];

  it.each(edits)("reads_an_edit: %j", (edit) => {
    expect(readEditMessage(structuredClone(editMessage(edit)))).toEqual(edit);
  });

  it.each([
    null,
    "text",
    { type: "other", edit: edits[4] },
    { type: "dearest:preview-edit" },
    { type: "dearest:preview-edit", edit: { kind: "other", pageId: "p", id: "a" } },
    { type: "dearest:preview-edit", edit: { kind: "remove", id: "a" } },
    { type: "dearest:preview-edit", edit: { kind: "move", pageId: "p", id: "a" } },
    { type: "dearest:preview-edit", edit: { kind: "add", pageId: "p", id: "a" } },
    { type: "dearest:preview-edit", edit: { kind: "content", pageId: "p", id: "a", changes: [] } },
    { type: "dearest:preview-edit", edit: { kind: "title", pageId: "p", title: 7 } },
  ])("ignores_a_bad_edit: %j", (data) => {
    expect(readEditMessage(data)).toBeNull();
  });

  it("accepts_only_a_document_with_all_edits", () => {
    const content = { name: "A", document, pageId: "p", mode: "edit" as const, received: 2 };

    expect(hasAllEdits(content, 3)).toBe(false);
    expect(hasAllEdits(content, 2)).toBe(true);
  });
});
