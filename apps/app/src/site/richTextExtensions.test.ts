import { isSafeHref } from "@dearest/blocks";
import { Editor } from "@tiptap/core";
import { Fragment, Slice } from "@tiptap/pm/model";
import { EditorState } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";
import { describe, expect, it } from "vite-plus/test";
import { extensions, HEADING_SHORTCUTS } from "./richTextExtensions";

// The test needs no DOM. An editor with no element does not run its plugins, so
// the test makes the state with the plugins of the editor.
const { schema, extensionManager } = new Editor({
  element: null,
  extensions,
  content: { type: "doc", content: [{ type: "paragraph" }] },
});
const plugins = extensionManager.plugins;

function newState(text = "") {
  const content = text ? [schema.text(text)] : [];
  const doc = schema.node("doc", null, [schema.node("paragraph", null, content)]);
  return EditorState.create({ doc, plugins });
}

function type(text: string) {
  let state = newState();
  state = state.apply(state.tr.insertText(text, 1));
  // The space ends the word. The automatic link then starts.
  return state.applyTransaction(state.tr.insertText(" ", state.doc.content.size - 1)).state;
}

const hrefs = (state: EditorState) => {
  const found: string[] = [];
  state.doc.descendants((node) => {
    for (const mark of node.marks) if (mark.type.name === "link") found.push(mark.attrs.href);
  });
  return found;
};

describe("automatic links", () => {
  it.each([
    ["www.hotel.com", "https://www.hotel.com"],
    ["sam@example.com", "mailto:sam@example.com"],
    ["https://a.com/x", "https://a.com/x"],
  ])("links_typed_text: %s", (text, href) => {
    expect(hrefs(type(text))).toEqual([href]);
    expect(isSafeHref(href)).toBe(true);
  });

  it.each(["ftp://a.com", "javascript:alert(1)", "hotel"])("does_not_link: %s", (text) => {
    expect(hrefs(type(text))).toEqual([]);
  });
});

// The paste handler reads the selection of the editor and changes the editor.
function pasteOnSelection(address: string) {
  const editor = new Editor({
    element: null,
    extensions,
    content: {
      type: "doc",
      content: [{ type: "paragraph", content: [{ type: "text", text: "our hotel" }] }],
    },
  });
  editor.commands.setTextSelection({ from: 1, to: 10 });
  const plugin = editor.extensionManager.plugins.find((candidate) =>
    (candidate as unknown as { key: string }).key.startsWith("handlePasteLink"),
  )!;
  const slice = new Slice(Fragment.from(editor.schema.text(address)), 0, 0);
  const view = { state: editor.state } as EditorView;
  plugin.props.handlePaste!.call(plugin, view, {} as ClipboardEvent, slice, false);
  return editor.state;
}

describe("paste of an address on selected text", () => {
  it.each([
    ["www.hotel.com", "https://www.hotel.com"],
    ["sam@example.com", "mailto:sam@example.com"],
  ])("links_the_selection: %s", (address, href) => {
    expect(hrefs(pasteOnSelection(address))).toEqual([href]);
  });

  it.each(["ftp://a.com", "javascript:alert(1)"])("does_not_link: %s", (address) => {
    expect(hrefs(pasteOnSelection(address))).toEqual([]);
  });
});

describe("links in pasted HTML", () => {
  const getAttrs = schema.marks.link.spec.parseDOM![0].getAttrs as (dom: unknown) => unknown;
  const parse = (href: string) => getAttrs({ getAttribute: () => href });

  it("keeps_a_safe_address", () => {
    expect(parse("https://a.com")).not.toBe(false);
  });

  it.each(["www.hotel.com", "sam@example.com", "ftp://a.com", "javascript:alert(1)"])(
    "drops_the_link: %s",
    (href) => {
      expect(parse(href)).toBe(false);
    },
  );
});

describe("the schema of the editor", () => {
  it("makes_only_what_a_guest_page_can_show", () => {
    expect(Object.keys(schema.nodes).sort()).toEqual([
      "bulletList",
      "doc",
      "hardBreak",
      "heading",
      "listItem",
      "orderedList",
      "paragraph",
      "text",
    ]);
    expect(Object.keys(schema.marks).sort()).toEqual(["bold", "italic", "link"]);
  });

  it("reads_h1_as_a_heading", () => {
    const rules = schema.nodes.heading.spec.parseDOM!.map(({ tag, attrs }) => [tag, attrs?.level]);

    expect(rules).toEqual([
      ["h1", 2],
      ["h2", 2],
      ["h3", 3],
    ]);
  });

  it.each([
    ["# ", 2],
    ["## ", 3],
    ["### ", undefined],
    ["a # ", undefined],
  ])("heading_shortcut: %j", (typed, level) => {
    expect(HEADING_SHORTCUTS.find(({ find }) => find.test(typed))?.level).toBe(level);
  });
});
