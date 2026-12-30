import { TextSection, type RichTextDoc, type TextContent } from "@dearest/blocks";
import { EditorContent, useEditor } from "@tiptap/react";
import { useState } from "react";
import { extensions } from "../site/richTextExtensions";
import type { BlockEditorProps } from "./blockEditors";
import classes from "./edit.module.css";

export function TextBlockEditor({
  content,
  label,
  autoFocus,
  onChange,
}: BlockEditorProps<TextContent>) {
  // The editor owns the text after the first render.
  const [options] = useState(() => ({
    autofocus: autoFocus,
    // An empty string makes a document with one empty paragraph.
    content: content.body.content.length > 0 ? content.body : "",
    editorProps: {
      attributes: { role: "textbox", "aria-multiline": "true", "aria-label": label },
    },
  }));
  const [empty, setEmpty] = useState(content.body.content.length === 0);
  const editor = useEditor({
    extensions,
    ...options,
    onCreate: ({ editor }) => setEmpty(editor.isEmpty),
    onUpdate: ({ editor }) => {
      setEmpty(editor.isEmpty);
      // The JSON can omit empty fields. The schema of the block accepts this.
      onChange({ body: editor.getJSON() as RichTextDoc });
    },
  });

  return (
    <TextSection>
      <EditorContent editor={editor} className={classes.text} data-empty={empty || undefined} />
    </TextSection>
  );
}
