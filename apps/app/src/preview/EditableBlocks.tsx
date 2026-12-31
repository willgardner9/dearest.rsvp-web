import { parseBlock, type SiteBlock, type SitePageData } from "@dearest/blocks";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { isEmptyBlock, type PageEdit } from "../site/draft";
import { SortableList } from "../site/SortableList";
import { BlockControls } from "./BlockControls";
import { blockEditors } from "./blockEditors";
import classes from "./edit.module.css";

// The name of a block in the labels, for example "text block 2".
function nameOf(block: SiteBlock | undefined, position: number): string {
  const parsed = block && parseBlock(block);
  return `${parsed ? blockEditors[parsed.type].name : "block"} ${position}`;
}

const capital = (text: string) => `${text[0].toUpperCase()}${text.slice(1)}`;

// The blocks of a page that the couple edits. This file knows nothing about text.
export function EditableBlocks({
  page,
  onEdit,
}: {
  page: SitePageData;
  onEdit: (edit: PageEdit) => void;
}) {
  const { blocks } = page;
  const pageId = page.id;
  // The block that gets the focus when it shows.
  const [newId, setNewId] = useState<string | null>(null);
  // The message for a screen reader after a move.
  const [status, setStatus] = useState("");
  const handles = useRef(new Map<string, HTMLButtonElement>());
  const start = useRef<HTMLButtonElement>(null);

  // The focus moves after the page shows the change.
  const focus = (id: string | undefined) =>
    requestAnimationFrame(() => (id ? handles.current.get(id) : start.current)?.focus());

  const add = (afterId: string | null) => {
    const id = crypto.randomUUID();
    setNewId(id);
    onEdit({ kind: "add", pageId, id, afterId });
  };

  const moveBy = (index: number, step: -1 | 1) => {
    const { id } = blocks[index];
    onEdit({ kind: "move", pageId, id, overId: blocks[index + step].id });
    setStatus(
      `${capital(nameOf(blocks[index], index + 1))} is now at position ${index + step + 1}.`,
    );
    focus(id);
  };

  const remove = (index: number) => {
    const block = blocks[index];
    const question = parseBlock(block) ? "Remove this text block?" : "Remove this block?";
    if (!isEmptyBlock(block) && !window.confirm(question)) {
      focus(block.id);
      return;
    }
    onEdit({ kind: "remove", pageId, id: block.id });
    focus((blocks[index + 1] ?? blocks[index - 1])?.id);
  };

  return (
    <>
      <SortableList
        ids={blocks.map((block) => block.id)}
        labelOf={(id) => {
          const index = blocks.findIndex((block) => block.id === id);
          return nameOf(blocks[index], index + 1);
        }}
        onMove={(id, overId) => onEdit({ kind: "move", pageId, id, overId })}
        onDragging={(dragging) => {
          // `main.tsx` stops the drag if the page changes.
          document.body.toggleAttribute("data-dragging", dragging);
        }}
        handleHasMenu
      >
        {blocks.map((block, index) => (
          <Block
            key={block.id}
            block={block}
            label={nameOf(block, index + 1)}
            autoFocus={block.id === newId}
            onChange={(changes) => onEdit({ kind: "content", pageId, id: block.id, changes })}
            controls={(handleRef, handleProps) => (
              <BlockControls
                label={nameOf(block, index + 1)}
                handleRef={(element) => {
                  handleRef(element);
                  if (element) handles.current.set(block.id, element);
                  else handles.current.delete(block.id);
                }}
                handleProps={handleProps}
                canMoveUp={index > 0}
                canMoveDown={index < blocks.length - 1}
                onAdd={() => add(block.id)}
                onMoveUp={() => moveBy(index, -1)}
                onMoveDown={() => moveBy(index, 1)}
                onRemove={() => remove(index)}
              />
            )}
          />
        ))}
      </SortableList>
      {blocks.length === 0 && (
        <section>
          <button ref={start} type="button" className={classes.start} onClick={() => add(null)}>
            Write something…
          </button>
        </section>
      )}
      <div role="status" className={classes.hidden}>
        {status}
      </div>
    </>
  );
}

function Block({
  block,
  label,
  autoFocus,
  onChange,
  controls,
}: {
  block: SiteBlock;
  label: string;
  autoFocus: boolean;
  onChange: (changes: Record<string, unknown>) => void;
  controls: (
    handleRef: (element: HTMLButtonElement | null) => void,
    handleProps: HTMLAttributes<HTMLButtonElement>,
  ) => ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition } =
    useSortable({ id: block.id });
  // The editor reads the block only one time. It must not close during an edit.
  const [initial] = useState(() => parseBlock(block));
  const Editor = initial && blockEditors[initial.type].Editor;

  return (
    <div
      ref={setNodeRef}
      className={classes.block}
      // `Translate` does not change the size of a block with a different height.
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      {controls(setActivatorNodeRef, { ...attributes, ...listeners })}
      {initial && Editor ? (
        <Editor
          content={initial.content}
          label={capital(label)}
          autoFocus={autoFocus}
          onChange={onChange}
        />
      ) : (
        <p className={classes.unknown}>This block cannot be edited here. Guests do not see it.</p>
      )}
    </div>
  );
}
