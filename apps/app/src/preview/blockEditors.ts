import type { TextContent } from "@dearest/blocks";
import type { ComponentType } from "react";
import { TextBlockEditor } from "./TextBlockEditor";

export type BlockEditorProps<Content> = {
  /** Only the first value. The editor then owns its content. */
  content: Content;
  /** For example "Text block 2". */
  label: string;
  autoFocus: boolean;
  onChange: (changes: Partial<Content>) => void;
};

/** The key is the block type. `name` is the text in the labels. */
export const blockEditors: {
  text: { name: "text block"; Editor: ComponentType<BlockEditorProps<TextContent>> };
} = {
  text: { name: "text block", Editor: TextBlockEditor },
};
