// The messages between the builder and the preview page.
import {
  findPage,
  gatePage,
  parseDocument,
  sitePages,
  type SiteDocument,
  type SitePageData,
} from "@dearest/blocks";

export type PreviewContent = { name: string; document: SiteDocument; pageId: string };

// Other scripts and browser extensions also send messages. The type tells which one is ours.
const TYPE = "dearest:preview";
const SELECT_TYPE = "dearest:preview-select";

export function previewMessage(content: PreviewContent): { type: typeof TYPE } & PreviewContent {
  return { type: TYPE, ...content };
}

/** Give `null` if the data is not a preview message with a valid document. */
export function readPreviewMessage(data: unknown): PreviewContent | null {
  if (typeof data !== "object" || data === null) return null;
  const { type, name, document, pageId } = data as Record<string, unknown>;
  if (type !== TYPE || typeof name !== "string" || typeof pageId !== "string") return null;
  const parsed = parseDocument(document);
  return parsed && { name, document: parsed, pageId };
}

/** Give the page that the preview shows: the page or the gate page `pageId`, or else Home. */
export function previewPage({ document, pageId }: PreviewContent): SitePageData | undefined {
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
