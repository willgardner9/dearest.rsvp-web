import type { SitePageData } from "@dearest/blocks";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ActionIcon, Button, Group, Paper, Text, TextInput, UnstyledButton } from "@mantine/core";
import {
  DotsSixVerticalIcon,
  FileTextIcon,
  FolderOpenIcon,
  HouseIcon,
  LockIcon,
  PlusIcon,
} from "@phosphor-icons/react";
import { useState, type FormEvent, type ReactNode } from "react";
import { PAGE_NAME_ERROR } from "./pages";
import classes from "./PageTree.module.css";
import { SortableList } from "./SortableList";

// The pages of the website, shown as files in a folder. The name of the folder is
// the name of the wedding. Home is always first, and the couple cannot move it.
// The password page is always last, and the couple cannot move it.
export function PageTree({
  folderName,
  pages,
  gate,
  selectedId,
  disabled,
  onSelect,
  onAdd,
  onMove,
  onDragging,
}: {
  folderName: string;
  /** The pages that guests can open. Home is first. */
  pages: SitePageData[];
  /** The page that a visitor without the password sees. */
  gate: SitePageData | undefined;
  selectedId: string | undefined;
  disabled: boolean;
  onSelect: (id: string) => void;
  onAdd: (title: string) => void;
  onMove: (id: string, overId: string) => void;
  onDragging: (dragging: boolean) => void;
}) {
  const movable = pages.filter((page) => page.slug !== "").map((page) => page.id);

  return (
    <Paper component="nav" withBorder p="xs" aria-label="Pages">
      <div className={classes.folder}>
        <FolderOpenIcon size={20} aria-hidden="true" className={classes.icon} />
        <Text fw={600} truncate title={folderName}>
          {folderName}
        </Text>
      </div>
      <SortableList
        ids={movable}
        labelOf={(id) => pages.find((page) => page.id === id)?.title ?? ""}
        onMove={onMove}
        onDragging={onDragging}
      >
        <ul className={classes.list}>
          {pages.map((page) => {
            const row = {
              page,
              selected: page.id === selectedId,
              onSelect: () => onSelect(page.id),
            };
            return page.slug === "" ? (
              <li key={page.id} className={classes.item}>
                <PageRow {...row} />
              </li>
            ) : (
              <SortablePage key={page.id} {...row} disabled={disabled} />
            );
          })}
          <li className={classes.item}>
            <AddPage disabled={disabled} onAdd={onAdd} />
          </li>
          {gate && (
            <li className={classes.item}>
              {/* The title in the data is not for the couple. */}
              <PageRow
                page={{ ...gate, title: "Password page" }}
                selected={gate.id === selectedId}
                onSelect={() => onSelect(gate.id)}
              />
            </li>
          )}
        </ul>
      </SortableList>
    </Paper>
  );
}

type PageRowProps = { page: SitePageData; selected: boolean; onSelect: () => void };

function PageRow({
  page,
  selected,
  onSelect,
  handle,
}: PageRowProps & {
  handle?: ReactNode;
}) {
  const Icon = page.kind === "gate" ? LockIcon : page.slug === "" ? HouseIcon : FileTextIcon;
  return (
    <div className={classes.row} data-selected={selected || undefined}>
      <UnstyledButton
        className={classes.page}
        aria-current={selected ? "true" : undefined}
        title={page.title}
        onClick={onSelect}
      >
        <Icon size={18} aria-hidden="true" className={classes.icon} />
        <Text size="sm" truncate>
          {page.title}
        </Text>
      </UnstyledButton>
      {handle}
    </div>
  );
}

function SortablePage({ disabled, ...row }: PageRowProps & { disabled: boolean }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: row.page.id, disabled });

  return (
    <li ref={setNodeRef} className={classes.item} data-moving={isDragging || undefined}>
      {/* Only the row moves. The tree lines stay in their position. */}
      <div style={{ transform: CSS.Translate.toString(transform), transition }}>
        <PageRow
          {...row}
          handle={
            <ActionIcon
              ref={setActivatorNodeRef}
              variant="subtle"
              color="gray"
              size="lg"
              disabled={disabled}
              aria-label={`Move the page ${row.page.title}`}
              className={classes.handle}
              {...attributes}
              {...listeners}
            >
              <DotsSixVerticalIcon size={20} aria-hidden="true" />
            </ActionIcon>
          }
        />
      </div>
    </li>
  );
}

// The last row of the folder. It changes to a form for the name of a new page.
function AddPage({ disabled, onAdd }: { disabled: boolean; onAdd: (title: string) => void }) {
  // `null` closes the form.
  const [name, setName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // After the form closes, the focus goes back to "Add page".
  const [closed, setClosed] = useState(false);

  const close = () => {
    setName(null);
    setError(null);
    setClosed(true);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (disabled || name === null) return;
    if (!name.trim()) {
      setError(PAGE_NAME_ERROR);
      return;
    }
    onAdd(name);
    close();
  };

  if (name === null) {
    return (
      <div className={classes.row}>
        <UnstyledButton
          className={classes.page}
          disabled={disabled}
          autoFocus={closed}
          onClick={() => setName("")}
        >
          <PlusIcon size={18} aria-hidden="true" className={classes.icon} />
          <Text size="sm">Add page</Text>
        </UnstyledButton>
      </div>
    );
  }

  return (
    <form
      className={classes.form}
      onSubmit={submit}
      onKeyDown={(event) => {
        // During IME composition, Escape stops the composition and not the form.
        const composing = event.nativeEvent.isComposing || event.keyCode === 229;
        if (event.key === "Escape" && !composing) close();
      }}
    >
      <Group gap="xs" align="flex-start">
        <TextInput
          className={classes.name}
          autoFocus
          aria-label="Page name"
          placeholder="Page name"
          maxLength={60}
          disabled={disabled}
          value={name}
          error={error}
          onChange={(event) => {
            setName(event.currentTarget.value);
            setError(null);
          }}
        />
        <Button type="submit" disabled={disabled}>
          Add
        </Button>
        <Button variant="default" onClick={close}>
          Cancel
        </Button>
      </Group>
    </form>
  );
}
