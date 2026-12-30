import type { ReactNode } from "react";
import * as v from "valibot";
import type { BlockDefinition } from "./registry";
import { isEmptyRichText, richTextSchema, type RichTextDoc } from "./richText";
import { RichTextView } from "./RichTextView";
import styles from "./textBlock.module.css";

export type TextContent = { body: RichTextDoc };

const defaults: TextContent = { body: { type: "doc", content: [] } };

/** The frame of a text block. The editor uses it too, so its text looks the same. */
export function TextSection({ children }: { children: ReactNode }) {
  return (
    <section className={styles.section}>
      <div className={styles.body}>{children}</div>
    </section>
  );
}

function TextBlock({ content: { body } }: { content: TextContent }) {
  if (isEmptyRichText(body)) {
    return null;
  }
  return (
    <TextSection>
      <RichTextView doc={body} />
    </TextSection>
  );
}

export const textBlock: BlockDefinition<TextContent> = {
  type: "text",
  schema: v.object({
    body: v.optional(richTextSchema, defaults.body),
  }),
  defaults,
  Component: TextBlock,
};
