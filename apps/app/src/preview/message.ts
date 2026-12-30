// The messages between the builder and the preview page.
import {
  findPage,
  gatePage,
  parseDocument,
  sitePages,
  type SiteDocument,
  type SitePageData,
} from "@dearest/blocks";
import type { PageEdit } from "../site/draft";

/** In `edit` mode, the couple can edit the page. In `view` mode, it looks like the guest page. */
export type PreviewMode = "edit" | "view";
export type PreviewContent = {
  name: string;
  document: SiteDocument;
  pageId: string;
  mode: PreviewMode;
  /** The number of edits that the builder received from this frame. */
  received: number;
};

// Other scripts and browser extensions also send messages. The type tells which one is ours.
const TYPE = "dearest:preview";
const SELECT_TYPE = "dearest:preview-select";
const EDIT_TYPE = "dearest:preview-edit";

export function previewMessage(content: PreviewContent): { type: typeof TYPE } & PreviewContent {
  return { type: TYPE, ...content };
}

/** Give `null` if the data is not a preview message with a valid document. */
export function readPreviewMessage(data: unknown): PreviewContent | null {
  if (typeof data !== "object" || data === null) return null;
  const { type, name, document, pageId, mode, received } = data as Record<string, unknown>;
  if (type !== TYPE || typeof name !== "string" || typeof pageId !== "string") return null;
  if ((mode !== "edit" && mode !== "view") || typeof received !== "number") return null;
  const parsed = parseDocument(document);
  return parsed && { name, document: parsed, pageId, mode, received };
}

/** Give the page that the preview shows: the page or the gate page `pageId`, or else Home. */
export function previewPage({
  document,
  pageId,
}: Pick<PreviewContent, "document" | "pageId">): SitePageData | undefined {
  const gate = gatePage(document);
  return (
    sitePages(document).find((page) => page.id === pageId) ??
    (gate?.id === pageId ? gate : findPage(document, ""))
  );
}

// The preview sends this message when the couple clicks a page link.
export function selectMessage(pageId: string): { type: typeof SELECT_TYPE; pageId: string } {
  return { type: SELECT_TYPE, pageId };
}

/** Give the page ID, or `null` if the data is not a select message. */
export function readSelectMessage(data: unknown): string | null {
  if (typeof data !== "object" || data === null) return null;
  const { type, pageId } = data as Record<string, unknown>;
  return type === SELECT_TYPE && typeof pageId === "string" ? pageId : null;
}

// The preview sends this message after each edit on the page.
export function editMessage(edit: PageEdit): { type: typeof EDIT_TYPE; edit: PageEdit } {
  return { type: EDIT_TYPE, edit };
}

/** Give the edit, or `null` if the data is not an edit message with a valid edit. */
export function readEditMessage(data: unknown): PageEdit | null {
  if (!isRecord(data) || data.type !== EDIT_TYPE || !isRecord(data.edit)) return null;
  const edit = data.edit;
  const text = (key: string) => typeof edit[key] === "string";
  if (!text("pageId")) return null;
  const valid =
    edit.kind === "title"
      ? text("title")
      : text("id") &&
        (edit.kind === "remove" ||
          (edit.kind === "content" && isRecord(edit.changes)) ||
          (edit.kind === "add" && (edit.afterId === null || text("afterId"))) ||
          (edit.kind === "move" && text("overId")));
  return valid ? (edit as PageEdit) : null;
}

// An old document must not replace newer text in the preview.
export function hasAllEdits(content: PreviewContent, sent: number): boolean {
  return content.received >= sent;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
