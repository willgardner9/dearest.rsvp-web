import { Editor, type JSONContent } from "@tiptap/core";
import { describe, expect, it } from "vite-plus/test";
import { extensions } from "../site/richTextExtensions";
import { lineFormat, setLineFormat } from "./lineFormat";

// The test needs no DOM. An editor with no element runs its commands.
const makeEditor = (node: JSONContent) =>
  new Editor({ element: null, extensions, content: { type: "doc", content: [node] } });
const paragraph = { type: "paragraph", content: [{ type: "text", text: "a" }] };

describe("line format", () => {
  it.each(["text", "heading", "subheading"] as const)("sets_the_line_format: %s", (format) => {
    const editor = makeEditor(paragraph);

    setLineFormat(editor, format);

    expect(lineFormat(editor.state)).toBe(format);
  });

  it("makes_a_heading_from_a_list_item", () => {
    const editor = makeEditor({
      type: "bulletList",
      content: [{ type: "listItem", content: [paragraph] }],
    });

    setLineFormat(editor, "heading");

    expect(editor.getJSON().content?.[0].type).toBe("heading");
  });
});
