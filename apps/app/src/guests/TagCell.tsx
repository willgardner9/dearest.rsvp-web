import { Group, TagsInput, Text, UnstyledButton } from "@mantine/core";
import { useHover } from "@mantine/hooks";
import { PencilSimpleIcon } from "@phosphor-icons/react";
import { useRef, useState, type FocusEvent, type KeyboardEvent } from "react";
import { ONE_LINE_TAGS, TagBadges, useTagPill } from "./cells";
import { escapeCancels } from "./escape";
import { cleanTags } from "./partyForm";

const MAX_TAGS = 10;

type Props = {
  tags: string[];
  /** The name of the party or the guest, for screen readers. */
  name: string;
  editing: boolean;
  locked: boolean;
  saving: boolean;
  allTags: string[];
  onEdit: () => void;
  onSave: (tags: string[]) => void;
  onCancel: () => void;
};

/** The tags of one row. A click changes them in the cell. */
export function TagCell(props: Props) {
  if (props.editing) return <TagField {...props} />;
  return <TagButton {...props} />;
}

// A box and a pencil show on hover and on focus, so the user sees that a click changes
// the tags.
function TagButton({ tags, name, locked, onEdit }: Props) {
  const { hovered, ref } = useHover<HTMLButtonElement>();
  const [focused, setFocused] = useState(false);
  const active = (hovered || focused) && !locked;
  return (
    <UnstyledButton
      ref={ref}
      aria-label={`Edit the tags of ${name}`}
      disabled={locked}
      onClick={onEdit}
      onFocus={(event) => setFocused(event.currentTarget.matches(":focus-visible"))}
      onBlur={() => setFocused(false)}
      w="100%"
      h={30}
      px={6}
      // The box starts left of the column, so the tags stay in line with the title.
      ml={-7}
      style={{
        border: `1px solid ${active ? "var(--mantine-color-gray-4)" : "transparent"}`,
        borderRadius: "var(--mantine-radius-default)",
        background: active ? "var(--mantine-color-body)" : undefined,
        cursor: locked ? "default" : "text",
      }}
    >
      <Group gap={4} wrap="nowrap" justify="space-between">
        {tags.length === 0 ? (
          <Text size="xs" c="dimmed">
            + tag
          </Text>
        ) : (
          <TagBadges tags={tags} />
        )}
        <PencilSimpleIcon aria-hidden style={{ flex: "none", opacity: active ? 0.6 : 0 }} />
      </Group>
    </UnstyledButton>
  );
}

// Enter on an empty field saves, and so does a click outside the field. Escape cancels.
function TagField({ tags, name, saving, allTags, onSave, onCancel }: Props) {
  const tagPill = useTagPill();
  const [value, setValue] = useState(tags);
  const [text, setText] = useState("");
  const cancelled = useRef(false);

  function save(next: string[]) {
    if (saving || cancelled.current) return;
    const clean = cleanTags(next).slice(0, MAX_TAGS);
    if (clean.join() === tags.join()) onCancel();
    else onSave(clean);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (escapeCancels(event)) {
      cancelled.current = true;
      onCancel();
    } else if (event.key === "Enter" && text.trim() === "" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      save(value);
    }
  }

  // Mantine adds the typed text after this call, so add it here too.
  function onBlur(event: FocusEvent<HTMLInputElement>) {
    save([...value, event.currentTarget.value]);
  }

  return (
    <TagsInput
      aria-label={`Tags of ${name}`}
      size="xs"
      autoFocus
      // The same box as the tags in view, so the tags do not move.
      w="100%"
      ml={-7}
      styles={ONE_LINE_TAGS}
      renderPill={tagPill}
      data={allTags}
      maxTags={MAX_TAGS}
      splitChars={[",", " "]}
      readOnly={saving}
      value={value}
      onChange={(next) => setValue(cleanTags(next))}
      searchValue={text}
      onSearchChange={setText}
      onKeyDown={onKeyDown}
      onBlur={onBlur}
    />
  );
}
