import type { Editor } from "@tiptap/core";
import type { EditorState } from "@tiptap/pm/state";

export type LineFormat = "text" | "heading" | "subheading";

/** The format of the line where the selection starts. */
export function lineFormat(state: EditorState): LineFormat {
  const line = state.selection.$from.parent;
  if (line.type.name !== "heading") return "text";
  return line.attrs.level === 2 ? "heading" : "subheading";
}

export function setLineFormat(editor: Editor, format: LineFormat): boolean {
  // A list item accepts only a paragraph, so the line leaves its list first.
  const chain = editor.chain().clearNodes();
  if (format === "text") return chain.run();
  return chain.setNode("heading", { level: format === "heading" ? 2 : 3 }).run();
}
