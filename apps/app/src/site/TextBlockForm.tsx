import type { TextContent } from "@dearest/blocks";
import { RichTextInput } from "./RichTextInput";

export function TextBlockForm({
  initialContent,
  autoFocus,
  disabled,
  onChange,
}: {
  initialContent: TextContent;
  autoFocus: boolean;
  disabled: boolean;
  /** Gets only the field that changed. */
  onChange: (changes: Partial<TextContent>) => void;
}) {
  return (
    <RichTextInput
      label="Text"
      initialValue={initialContent.body}
      autoFocus={autoFocus}
      disabled={disabled}
      onChange={(body) => onChange({ body })}
    />
  );
}
