import type { SiteDocument } from "@dearest/blocks";
import { describe, expect, it } from "vite-plus/test";
import { previewMessage, readPreviewMessage } from "./message";

const document: SiteDocument = { schemaVersion: 1, pages: [] };

describe("readPreviewMessage", () => {
  it("reads the message that the builder sends", () => {
    const content = { name: "Alex & Sam", document };
    // `postMessage` makes a structured clone of the message.
    expect(readPreviewMessage(structuredClone(previewMessage(content)))).toEqual(content);
  });

  it.each([
    null,
    undefined,
    "text",
    7,
    {},
    { type: "other", name: "Alex & Sam", document },
    { type: "dearest:preview", document },
    { type: "dearest:preview", name: 7, document },
    { type: "dearest:preview", name: "Alex & Sam" },
    { type: "dearest:preview", name: "Alex & Sam", document: { schemaVersion: 2, pages: [] } },
  ])("ignores a message that is not valid: %j", (data) => {
    expect(readPreviewMessage(data)).toBeNull();
  });
});
