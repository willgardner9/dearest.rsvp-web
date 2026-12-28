import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";
import { parseBlock, renderBlock } from "./registry";

const block = (type: string, content: unknown) => ({ id: "b1", type, content });

describe("parseBlock", () => {
  it("gives_the_content_with_defaults", () => {
    expect(parseBlock(block("text", { heading: "Travel" }))).toStrictEqual({
      id: "b1",
      type: "text",
      content: { heading: "Travel", body: { type: "doc", content: [] } },
    });
  });

  it.each([
    ["an unknown type", block("photo", {})],
    ["the name of an object property", block("constructor", {})],
    ["a bad field", block("text", { heading: 5 })],
  ])("gives_null_for %s", (_name, input) => {
    expect(parseBlock(input)).toBeNull();
  });
});

describe("renderBlock", () => {
  it("renders_the_component_of_the_type", () => {
    const parsed = parseBlock(block("text", { heading: "Travel" }));

    expect(renderToStaticMarkup(renderBlock(parsed!))).toContain("Travel</h2>");
  });
});
