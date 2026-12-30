import { Input } from "@mantine/core";
import { RichTextEditor } from "@mantine/tiptap";
import { useEditor } from "@tiptap/react";
import type { RichTextDoc } from "@dearest/blocks";
import { useEffect, useState } from "react";
import { extensions } from "./richTextExtensions";

export function RichTextInput({
  label,
  initialValue,
  onChange,
  disabled = false,
  autoFocus = false,
}: {
  label: string;
  initialValue: RichTextDoc;
  onChange: (value: RichTextDoc) => void;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  // The editor owns the text after the first render.
  const [options] = useState(() => ({
    autofocus: autoFocus,
    // An empty string makes a document with one empty paragraph.
    content: initialValue.content.length > 0 ? initialValue : "",
    editorProps: {
      // The bar of the editor covers the bottom of the screen. Keep the cursor above it.
      scrollThreshold: { top: 0, right: 0, bottom: 96, left: 0 },
      scrollMargin: { top: 5, right: 5, bottom: 96, left: 5 },
      attributes: { role: "textbox", "aria-multiline": "true", "aria-label": label },
    },
  }));
  const editor = useEditor({
    extensions,
    ...options,
    // The JSON can omit empty fields. The schema of the block accepts this.
    onUpdate: ({ editor }) => onChange(editor.getJSON() as RichTextDoc),
  });

  useEffect(() => {
    // `false` gives no update event, because the text does not change.
    editor.setEditable(!disabled, false);
  }, [editor, disabled]);

  return (
    <Input.Wrapper label={label} labelElement="div">
      {/* The rich text format has no link target, so hide that switch. */}
      <RichTextEditor editor={editor} styles={{ linkEditorExternalControl: { display: "none" } }}>
        <RichTextEditor.Toolbar>
          <RichTextEditor.ControlsGroup>
            <RichTextEditor.H2 />
            <RichTextEditor.H3 />
          </RichTextEditor.ControlsGroup>
          <RichTextEditor.ControlsGroup>
            <RichTextEditor.Bold />
            <RichTextEditor.Italic />
          </RichTextEditor.ControlsGroup>
          <RichTextEditor.ControlsGroup>
            <RichTextEditor.Link />
            <RichTextEditor.Unlink />
          </RichTextEditor.ControlsGroup>
          <RichTextEditor.ControlsGroup>
            <RichTextEditor.BulletList />
            <RichTextEditor.OrderedList />
          </RichTextEditor.ControlsGroup>
        </RichTextEditor.Toolbar>
        <RichTextEditor.Content />
      </RichTextEditor>
    </Input.Wrapper>
  );
}
