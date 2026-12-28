import * as v from "valibot";
import type { BlockDefinition } from "./registry";
import { isEmptyRichText, richTextSchema, type RichTextDoc } from "./richText";
import { RichTextView } from "./RichTextView";
import styles from "./textBlock.module.css";

export type TextContent = { heading: string; body: RichTextDoc };

const defaults: TextContent = { heading: "", body: { type: "doc", content: [] } };

function TextBlock({ content: { heading, body } }: { content: TextContent }) {
  const hasHeading = heading.trim() !== "";
  const hasBody = !isEmptyRichText(body);
  if (!hasHeading && !hasBody) {
    return null;
  }
  return (
    <section className={styles.section}>
      {hasHeading && <h2 className={styles.heading}>{heading}</h2>}
      {hasBody && (
        <div className={styles.body}>
          <RichTextView doc={body} />
        </div>
      )}
    </section>
  );
}

export const textBlock: BlockDefinition<TextContent> = {
  type: "text",
  schema: v.object({
    heading: v.optional(v.string(), defaults.heading),
    body: v.optional(richTextSchema, defaults.body),
  }),
  defaults,
  Component: TextBlock,
};
