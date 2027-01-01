import { Badge, Group, TagsInput, Text, UnstyledButton } from "@mantine/core";
import { useRef, useState, type FocusEvent, type KeyboardEvent } from "react";
import { ONE_LINE_TAGS } from "./cells";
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
  return (
    <UnstyledButton
      aria-label={`Edit the tags of ${props.name}`}
      disabled={props.locked}
      onClick={props.onEdit}
      w="100%"
      mih={22}
    >
      {props.tags.length === 0 ? (
        <Text size="xs" c="dimmed">
          + tag
        </Text>
      ) : (
        <Group gap={4} wrap="nowrap" style={{ overflow: "hidden" }}>
          {props.tags.map((tag) => (
            <Badge key={tag} size="sm" variant="light" tt="none" style={{ flex: "none" }}>
              {tag}
            </Badge>
          ))}
        </Group>
      )}
    </UnstyledButton>
  );
}

// Enter on an empty field saves, and so does a click outside the field. Escape cancels.
function TagField({ tags, name, saving, allTags, onSave, onCancel }: Props) {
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
      styles={ONE_LINE_TAGS}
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
