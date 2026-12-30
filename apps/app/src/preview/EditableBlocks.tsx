import { parseBlock, type SiteBlock, type SitePageData } from "@dearest/blocks";
import { useState } from "react";
import type { PageEdit } from "../site/draft";
import { blockEditors } from "./blockEditors";
import classes from "./edit.module.css";

// The blocks of a page that the couple edits. This file knows nothing about text.
export function EditableBlocks({
  page,
  onEdit,
}: {
  page: SitePageData;
  onEdit: (edit: PageEdit) => void;
}) {
  return page.blocks.map((block, index) => (
    <Block
      key={block.id}
      block={block}
      position={index + 1}
      onChange={(changes) => onEdit({ kind: "content", pageId: page.id, id: block.id, changes })}
    />
  ));
}

function Block({
  block,
  position,
  onChange,
}: {
  block: SiteBlock;
  /** The first block has 1. */
  position: number;
  onChange: (changes: Record<string, unknown>) => void;
}) {
  // The editor reads the block only one time. It must not close during an edit.
  const [initial] = useState(() => parseBlock(block));
  if (!initial) {
    return (
      <p className={classes.unknown}>This block cannot be edited here. Guests do not see it.</p>
    );
  }
  const { name, Editor } = blockEditors[initial.type];
  return (
    <Editor
      content={initial.content}
      label={`${name[0].toUpperCase()}${name.slice(1)} ${position}`}
      autoFocus={false}
      onChange={onChange}
    />
  );
}
