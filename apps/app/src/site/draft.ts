import {
  gatePage,
  isEmptyRichText,
  parseBlock,
  sitePages,
  textBlock,
  type SiteBlock,
  type SiteDocument,
} from "@dearest/blocks";
import { renamePage } from "./pages";

// Each edit changes only the blocks of one page. It copies each object that it
// changes, so all the fields that the builder does not know stay in the document.
// If an edit has no effect, the function gives the same document.
// The couple can edit the pages that guests can open, and the gate page.
// An edit of a different page has no effect.
function editPageBlocks(
  document: SiteDocument,
  pageId: string,
  edit: (blocks: SiteBlock[]) => SiteBlock[],
): SiteDocument {
  const gate = gatePage(document);
  const target =
    sitePages(document).find((page) => page.id === pageId) ??
    (gate?.id === pageId ? gate : undefined);
  if (!target) return document;
  const blocks = edit(target.blocks);
  if (blocks === target.blocks) return document;
  return {
    ...document,
    pages: document.pages.map((page) => (page === target ? { ...page, blocks } : page)),
  };
}

// A block that the builder cannot read can have content, so it is not empty.
export function isEmptyBlock(block: SiteBlock): boolean {
  const parsed = parseBlock(block);
  return parsed !== null && isEmptyRichText(parsed.content.body);
}

// The new block goes after the block `afterId`. Without it, the block goes at the end.
export function addTextBlock(
  document: SiteDocument,
  pageId: string,
  id: string,
  afterId: string | null = null,
): SiteDocument {
  // Each new block gets its own copy of the default content.
  const block = { id, type: textBlock.type, content: structuredClone(textBlock.defaults) };
  return editPageBlocks(document, pageId, (blocks) => {
    const after = blocks.findIndex((other) => other.id === afterId);
    const at = after === -1 ? blocks.length : after + 1;
    return [...blocks.slice(0, at), block, ...blocks.slice(at)];
  });
}

export function updateBlockContent(
  document: SiteDocument,
  pageId: string,
  id: string,
  changes: Record<string, unknown>,
): SiteDocument {
  return editPageBlocks(document, pageId, (blocks) => {
    if (!blocks.some((block) => block.id === id)) return blocks;
    return blocks.map((block) => {
      if (block.id !== id) return block;
      // The content of a stored block can be absent, or it can be a value that is not an object.
      const { content } = block;
      const isObject = typeof content === "object" && content !== null && !Array.isArray(content);
      return { ...block, content: { ...(isObject ? content : {}), ...changes } };
    });
  });
}

export function removeBlock(document: SiteDocument, pageId: string, id: string): SiteDocument {
  return editPageBlocks(document, pageId, (blocks) => {
    if (!blocks.some((block) => block.id === id)) return blocks;
    return blocks.filter((block) => block.id !== id);
  });
}

// Moves the block `id` to the position of the block `overId`.
export function moveBlock(
  document: SiteDocument,
  pageId: string,
  id: string,
  overId: string,
): SiteDocument {
  return editPageBlocks(document, pageId, (blocks) => {
    const from = blocks.findIndex((block) => block.id === id);
    const to = blocks.findIndex((block) => block.id === overId);
    if (from === -1 || to === -1 || from === to) return blocks;
    const moved = [...blocks];
    moved.splice(to, 0, ...moved.splice(from, 1));
    return moved;
  });
}

export function hasUnpublishedChanges(versions: {
  updated_at: string;
  published_at: string | null;
}): boolean {
  const { updated_at, published_at } = versions;
  return published_at === null || Date.parse(updated_at) > Date.parse(published_at);
}

/** An edit that the couple makes on the page. */
export type PageEdit = { pageId: string } & (
  | { kind: "content"; id: string; changes: Record<string, unknown> }
  | { kind: "add"; id: string; afterId: string | null } // `null` adds at the end
  | { kind: "move"; id: string; overId: string }
  | { kind: "remove"; id: string }
  | { kind: "title"; title: string }
);

export function applyPageEdit(document: SiteDocument, edit: PageEdit): SiteDocument {
  switch (edit.kind) {
    case "content":
      return updateBlockContent(document, edit.pageId, edit.id, edit.changes);
    case "add":
      return addTextBlock(document, edit.pageId, edit.id, edit.afterId);
    case "move":
      return moveBlock(document, edit.pageId, edit.id, edit.overId);
    case "remove":
      return removeBlock(document, edit.pageId, edit.id);
    case "title":
      return renamePage(document, edit.pageId, edit.title);
  }
}
