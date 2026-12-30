import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import {
  LinkIcon,
  ListBulletsIcon,
  ListNumbersIcon,
  TextBIcon,
  TextItalicIcon,
  type Icon,
} from "@phosphor-icons/react";
import { useEffect, useState, type FormEvent } from "react";
import { normalizeHref } from "../site/linkHref";
import classes from "./edit.module.css";
import { lineFormat, setLineFormat, type LineFormat } from "./lineFormat";

export function FormatToolbar({ editor }: { editor: Editor }) {
  // `null` closes the link form.
  const [address, setAddress] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({
      format: lineFormat(editor.state),
      bold: editor.isActive("bold"),
      italic: editor.isActive("italic"),
      link: editor.isActive("link"),
      bulletList: editor.isActive("bulletList"),
      orderedList: editor.isActive("orderedList"),
    }),
  });

  // The link form is for one selection. A return to the text closes it.
  useEffect(() => {
    const close = () => {
      setAddress(null);
      setError(false);
    };
    editor.on("focus", close);
    editor.on("selectionUpdate", close);
    return () => {
      editor.off("focus", close);
      editor.off("selectionUpdate", close);
    };
  }, [editor]);

  const closeLink = () => {
    setAddress(null);
    setError(false);
    editor.commands.focus();
  };

  const applyLink = (event: FormEvent) => {
    event.preventDefault();
    const href = normalizeHref(address ?? "");
    if (href === null) {
      setError(true);
      return;
    }
    const chain = editor.chain().focus().extendMarkRange("link");
    // With no selected text and no link, the address is the text of the new link.
    if (editor.state.selection.empty && !state.link) {
      chain.insertContent({
        type: "text",
        text: address!.trim(),
        marks: [{ type: "link", attrs: { href } }],
      });
    } else {
      chain.setLink({ href });
    }
    chain.run();
    closeLink();
  };

  if (address !== null) {
    return (
      <form
        className={classes.toolbar}
        noValidate
        onSubmit={applyLink}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          closeLink();
        }}
      >
        <input
          autoFocus
          className={classes.address}
          aria-label="Link address"
          aria-invalid={error || undefined}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={address}
          onChange={(event) => {
            setAddress(event.currentTarget.value);
            setError(false);
          }}
        />
        {/* A press must not take the focus. Some browsers then close the toolbar. */}
        <button
          type="submit"
          className={classes.tool}
          onMouseDown={(event) => event.preventDefault()}
        >
          Apply
        </button>
        <button
          type="button"
          className={classes.tool}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            editor.chain().focus().extendMarkRange("link").unsetLink().run();
            closeLink();
          }}
        >
          Remove link
        </button>
        {error && (
          <span role="alert" className={classes.linkError}>
            Enter a web address or an email address.
          </span>
        )}
      </form>
    );
  }

  const button = (label: string, pressed: boolean, ButtonIcon: Icon, run: () => void) => (
    <button
      type="button"
      className={classes.tool}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      // A press must not remove the selection.
      onMouseDown={(event) => event.preventDefault()}
      onClick={run}
    >
      <ButtonIcon size={18} aria-hidden="true" />
    </button>
  );

  return (
    <div role="toolbar" aria-label="Text format" className={classes.toolbar}>
      <select
        aria-label="Line format"
        className={classes.tool}
        value={state.format}
        onChange={(event) => {
          setLineFormat(editor, event.currentTarget.value as LineFormat);
          editor.commands.focus();
        }}
      >
        <option value="text">Text</option>
        <option value="heading">Heading</option>
        <option value="subheading">Subheading</option>
      </select>
      {button("Bold", state.bold, TextBIcon, () => editor.chain().focus().toggleBold().run())}
      {button("Italic", state.italic, TextItalicIcon, () =>
        editor.chain().focus().toggleItalic().run(),
      )}
      {button("Link", state.link, LinkIcon, () =>
        setAddress((editor.getAttributes("link").href as string | undefined) ?? ""),
      )}
      {button("Bullet list", state.bulletList, ListBulletsIcon, () =>
        editor.chain().focus().toggleBulletList().run(),
      )}
      {button("Numbered list", state.orderedList, ListNumbersIcon, () =>
        editor.chain().focus().toggleOrderedList().run(),
      )}
    </div>
  );
}
