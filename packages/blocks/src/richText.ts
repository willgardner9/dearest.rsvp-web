import * as v from "valibot";

// A subset of the Tiptap JSON. Lists do not nest.
export type Mark =
  | { type: "bold" }
  | { type: "italic" }
  | { type: "link"; attrs: { href: string } };
export type Inline = { type: "text"; text: string; marks: Mark[] } | { type: "hardBreak" };
export type Paragraph = { type: "paragraph"; content: Inline[] };
export type Heading = { type: "heading"; attrs: { level: 2 | 3 }; content: Inline[] };
export type ListItem = { type: "listItem"; content: Paragraph[] };
export type RichTextNode =
  | Paragraph
  | Heading
  | { type: "bulletList"; content: ListItem[] }
  | { type: "orderedList"; attrs: { start: number }; content: ListItem[] };
export type RichTextDoc = { type: "doc"; content: RichTextNode[] };

/** True if a link can use this address. The check reads the text as it is, without a trim. */
export function isSafeHref(href: string): boolean {
  return /^(https?:\/\/|mailto:|tel:)/i.test(href);
}

const markSchema = v.variant("type", [
  v.object({ type: v.literal("bold") }),
  v.object({ type: v.literal("italic") }),
  v.object({
    type: v.literal("link"),
    attrs: v.object({ href: v.pipe(v.string(), v.check(isSafeHref)) }),
  }),
]);

const inlineSchema = v.variant("type", [
  v.object({
    type: v.literal("text"),
    text: v.string(),
    marks: v.optional(v.array(markSchema), []),
  }),
  v.object({ type: v.literal("hardBreak") }),
]);

// ProseMirror throws on an empty text node, and then the editor opens empty.
const inlinesSchema = v.pipe(
  v.array(inlineSchema),
  v.transform((inlines) =>
    inlines.filter((inline) => inline.type !== "text" || inline.text !== ""),
  ),
);

const paragraphSchema = v.object({
  type: v.literal("paragraph"),
  content: v.optional(inlinesSchema, []),
});

const headingSchema = v.object({
  type: v.literal("heading"),
  attrs: v.object({ level: v.picklist([2, 3]) }),
  content: v.optional(inlinesSchema, []),
});

const listItemSchema = v.object({
  type: v.literal("listItem"),
  content: v.optional(v.array(paragraphSchema), []),
});

const nodeSchema = v.variant("type", [
  paragraphSchema,
  headingSchema,
  v.object({
    type: v.literal("bulletList"),
    content: v.optional(v.array(listItemSchema), []),
  }),
  v.object({
    type: v.literal("orderedList"),
    // A bad start number does not reject the block. The list then starts at 1.
    attrs: v.fallback(
      v.optional(v.object({ start: v.fallback(v.pipe(v.number(), v.integer()), 1) }), { start: 1 }),
      { start: 1 },
    ),
    content: v.optional(v.array(listItemSchema), []),
  }),
]);

export const richTextSchema: v.GenericSchema<unknown, RichTextDoc> = v.object({
  type: v.literal("doc"),
  content: v.optional(v.array(nodeSchema), []),
});

/** True if the document shows no text to a guest. */
export function isEmptyRichText(doc: RichTextDoc): boolean {
  const isBlank = (line: Paragraph | Heading) =>
    line.content.every((inline) => inline.type !== "text" || inline.text.trim() === "");
  return doc.content.every((node) =>
    node.type === "paragraph" || node.type === "heading"
      ? isBlank(node)
      : node.content.every((item) => item.content.every(isBlank)),
  );
}
