import { Input } from "@mantine/core";
import { RichTextEditor } from "@mantine/tiptap";
import { Link } from "@tiptap/extension-link";
import { ListItem } from "@tiptap/extension-list";
import { useEditor } from "@tiptap/react";
import { StarterKit } from "@tiptap/starter-kit";
import { isSafeHref, type RichTextDoc } from "@dearest/blocks";
import { useEffect, useState } from "react";
import { normalizeHref } from "./linkHref";

// The link control gives the text that the user typed. Change it to a safe address.
const SafeLink = Link.extend({
  addCommands() {
    const commands = this.parent!();
    return {
      ...commands,
      setLink: (attributes) => (props) => {
        const href = normalizeHref(attributes.href);
        return href === null ? false : commands.setLink!({ ...attributes, href })(props);
      },
    };
  },
});

// The editor can only make the nodes and marks of the rich text format.
// `trailingNode` changes a document when the editor opens, so it is off.
const extensions = [
  StarterKit.configure({
    heading: false,
    blockquote: false,
    code: false,
    codeBlock: false,
    horizontalRule: false,
    strike: false,
    underline: false,
    link: false,
    listItem: false,
    trailingNode: false,
  }),
  // A list does not nest.
  ListItem.extend({ content: "paragraph" }),
  SafeLink.configure({
    openOnClick: false,
    defaultProtocol: "https",
    isAllowedUri: (url) => isSafeHref(url),
    // A paste of an address on selected text uses this check, not `isAllowedUri`.
    shouldAutoLink: (url) => isSafeHref(url),
  }),
];

export function RichTextInput({
  label,
  initialValue,
  onChange,
  disabled = false,
}: {
  label: string;
  initialValue: RichTextDoc;
  onChange: (value: RichTextDoc) => void;
  disabled?: boolean;
}) {
  // The editor owns the text after the first render.
  const [options] = useState(() => ({
    // An empty string makes a document with one empty paragraph.
    content: initialValue.content.length > 0 ? initialValue : "",
    editorProps: {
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
