import type { TextContent } from "@dearest/blocks";
import { Stack, TextInput } from "@mantine/core";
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
    <Stack gap="sm">
      <TextInput
        label="Heading (optional)"
        defaultValue={initialContent.heading}
        autoFocus={autoFocus}
        onChange={(event) => onChange({ heading: event.currentTarget.value })}
      />
      <RichTextInput
        label="Text"
        initialValue={initialContent.body}
        disabled={disabled}
        onChange={(body) => onChange({ body })}
      />
    </Stack>
  );
}
