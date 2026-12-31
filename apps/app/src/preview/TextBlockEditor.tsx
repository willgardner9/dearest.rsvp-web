import { TextSection, type RichTextDoc, type TextContent } from "@dearest/blocks";
import { EditorContent, useEditor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import { useMemo, useState } from "react";
import { extensions } from "../site/richTextExtensions";
import type { BlockEditorProps } from "./blockEditors";
import classes from "./edit.module.css";
import { FormatToolbar } from "./FormatToolbar";

// A touch screen shows its own menu at the selection.
const isTouch = () => window.matchMedia("(pointer: coarse)").matches;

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
  }));
  // The position of the block gives the name. A move changes it.
  const editorProps = useMemo(
    () => ({ attributes: { role: "textbox", "aria-multiline": "true", "aria-label": label } }),
    [label],
  );
  const editor = useEditor({
    extensions,
    ...options,
    editorProps,
    onUpdate: ({ editor }) => {
      // The JSON can omit empty fields. The schema of the block accepts this.
      onChange({ body: editor.getJSON() as RichTextDoc });
    },
  });

  const [touch] = useState(isTouch);
  // True if the focus is in the text or in its toolbar.
  const [active, setActive] = useState(false);

  return (
    <div
      onFocus={() => setActive(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setActive(false);
      }}
    >
      {touch && active && (
        <div className={classes.touchToolbar}>
          <FormatToolbar editor={editor} />
        </div>
      )}
      <TextSection>
        <EditorContent editor={editor} className={classes.text} />
      </TextSection>
      {!touch && (
        <BubbleMenu editor={editor} className={classes.bubble}>
          {/* The menu does not always hide when the focus goes away. */}
          {active && <FormatToolbar editor={editor} />}
        </BubbleMenu>
      )}
    </div>
  );
}
