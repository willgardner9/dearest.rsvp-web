// The message that the builder sends to the preview page.
import { parseDocument, type SiteDocument } from "@dearest/blocks";

export type PreviewContent = { name: string; document: SiteDocument };

// Other scripts and browser extensions also send messages. The type tells which one is ours.
const TYPE = "dearest:preview";

export function previewMessage(content: PreviewContent): { type: typeof TYPE } & PreviewContent {
  return { type: TYPE, ...content };
}

/** Give `null` if the data is not a preview message with a valid document. */
export function readPreviewMessage(data: unknown): PreviewContent | null {
  if (typeof data !== "object" || data === null) return null;
  const { type, name, document } = data as Record<string, unknown>;
  if (type !== TYPE || typeof name !== "string") return null;
  const parsed = parseDocument(document);
  return parsed && { name, document: parsed };
}
