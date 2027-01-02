import type { SitePageData } from "@dearest/blocks";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ActionIcon, Button, Group, Text, TextInput, UnstyledButton } from "@mantine/core";
import {
  DotsSixVerticalIcon,
  EnvelopeSimpleIcon,
  FileTextIcon,
  HouseIcon,
  LockIcon,
  PlusIcon,
} from "@phosphor-icons/react";
import { useState, type FormEvent, type ReactNode } from "react";
import { PAGE_NAME_ERROR } from "./pages";
import classes from "./PageList.module.css";
import { SortableList } from "./SortableList";

// The pages of the website in one list. Home is always first, and the couple cannot
// move it. The password page is below a line, because it is not in the site navigation.
export function PageList({
  pages,
  gate,
  selectedId,
  disabled,
  onSelect,
  onAdd,
  onAddRsvp,
  onMove,
  onDragging,
}: {
  /** The pages that guests can open. Home is first. */
  pages: SitePageData[];
  /** The page that a visitor without the password sees. */
  gate: SitePageData | undefined;
  selectedId: string | undefined;
  disabled: boolean;
  onSelect: (id: string) => void;
  onAdd: (title: string) => void;
  /** Absent when the website has an RSVP page. */
  onAddRsvp: (() => void) | undefined;
  onMove: (id: string, overId: string) => void;
  onDragging: (dragging: boolean) => void;
}) {
  const movable = pages.filter((page) => page.slug !== "").map((page) => page.id);

  return (
    <nav aria-label="Pages">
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
              <li key={page.id}>
                <PageRow {...row} />
              </li>
            ) : (
              <SortablePage key={page.id} {...row} disabled={disabled} />
            );
          })}
          <li>
            <AddPage disabled={disabled} onAdd={onAdd} />
          </li>
          {onAddRsvp && (
            <li>
              <div className={`${classes.row} ${classes.add}`}>
                <UnstyledButton className={classes.page} disabled={disabled} onClick={onAddRsvp}>
                  <PlusIcon size={18} aria-hidden="true" className={classes.icon} />
                  <Text size="sm">Add RSVP page</Text>
                </UnstyledButton>
              </div>
            </li>
          )}
          {gate && (
            <li className={classes.gate}>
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
    </nav>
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
  const Icon =
    page.kind === "gate"
      ? LockIcon
      : page.slug === ""
        ? HouseIcon
        : page.kind === "rsvp"
          ? EnvelopeSimpleIcon
          : FileTextIcon;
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
    <li
      ref={setNodeRef}
      className={classes.item}
      data-moving={isDragging || undefined}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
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
    </li>
  );
}

// The row after the pages. It changes to a form for the name of a new page.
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
      <div className={`${classes.row} ${classes.add}`}>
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
