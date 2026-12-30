import { DotsSixVerticalIcon, PlusIcon } from "@phosphor-icons/react";
import {
  useEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type Ref,
} from "react";
import classes from "./edit.module.css";

// The "+" button and the handle of a block. The handle moves the block and opens a menu.
export function BlockControls({
  label,
  handleRef,
  handleProps,
  canMoveUp,
  canMoveDown,
  onAdd,
  onMoveUp,
  onMoveDown,
  onRemove,
}: {
  /** The name of the block, for example "text block 2". */
  label: string;
  handleRef: Ref<HTMLButtonElement>;
  handleProps: HTMLAttributes<HTMLButtonElement>;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onAdd: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  const items = () => [
    ...(menu.current?.querySelectorAll<HTMLButtonElement>("button:enabled") ?? []),
  ];

  useEffect(() => {
    if (!open) return;
    items()[0]?.focus();
    const outside = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const close = () => setOpen(false);
    document.addEventListener("pointerdown", outside);
    // A click outside the frame gives no pointer event here.
    window.addEventListener("blur", close);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("blur", close);
    };
  }, [open]);

  const closeToHandle = () => {
    setOpen(false);
    root.current?.querySelector<HTMLButtonElement>("[aria-haspopup]")?.focus();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape" || event.key === "Tab") {
      event.preventDefault();
      closeToHandle();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const list = items();
    const step = event.key === "ArrowDown" ? 1 : -1;
    const at = list.indexOf(document.activeElement as HTMLButtonElement);
    list[(at + step + list.length) % list.length]?.focus();
  };

  const run = (action: () => void) => () => {
    setOpen(false);
    action();
  };

  return (
    <div ref={root} className={classes.controls} data-open={open || undefined}>
      <button type="button" className={classes.control} aria-label="Add text below" onClick={onAdd}>
        <PlusIcon size={18} aria-hidden="true" />
      </button>
      <button
        type="button"
        {...handleProps}
        ref={handleRef}
        className={`${classes.control} ${classes.handle}`}
        aria-label={`Move or change ${label}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <DotsSixVerticalIcon size={18} aria-hidden="true" />
      </button>
      {open && (
        <div ref={menu} role="menu" className={classes.menu} onKeyDown={onKeyDown}>
          <button type="button" role="menuitem" disabled={!canMoveUp} onClick={run(onMoveUp)}>
            Move up
          </button>
          <button type="button" role="menuitem" disabled={!canMoveDown} onClick={run(onMoveDown)}>
            Move down
          </button>
          <button type="button" role="menuitem" onClick={run(onRemove)}>
            Remove
          </button>
        </div>
      )}
    </div>
  );
}
