import {
  Accordion,
  ActionIcon,
  Code,
  Group,
  Paper,
  Stack,
  Text,
  Title,
  Tooltip,
} from "@mantine/core";
import { CaretLineLeftIcon, QuestionIcon } from "@phosphor-icons/react";
import { useRef, useState, type ChangeEvent, type KeyboardEvent, type SyntheticEvent } from "react";
import { createPortal } from "react-dom";
import { errorMessage, useAddParties } from "../api";
import { highlight, type Kind, type Part } from "./highlight";
import { Highlighted, HighlightedTextarea } from "./HighlightedTextarea";
import { parseLines } from "./parseParties";
import { PreviewCard } from "./PreviewCard";
import { canAdd, lineAt, shownErrors, typedLine } from "./preview";

// One line with each part that has a colour.
const SAMPLE = "The Smiths #family: Jo #uni, Sam sam@example.com, +1";

const keyPart = (text: string, kind: Kind | null = null): Part => ({ text, kind, error: false });

// The name of each part, in the order of the line above.
const KEY: Part[] = [
  keyPart("Party name ", "party"),
  keyPart("#tag", "tag"),
  keyPart(":", "party"),
  keyPart(" Guest "),
  keyPart("#tag", "tag"),
  keyPart(", Guest "),
  keyPart("email/phone", "contact"),
  keyPart(", "),
  keyPart("+1", "plus"),
];

const MORE_EXAMPLES = [
  ["Priya Patel", "One guest"],
  ["John Smith, Amanda Smith", "Two guests, one party"],
  ["The Patels: Asha #uni, Dev", "A tag on one guest"],
  ["Priya Patel, +2", "Two plus ones"],
] as const;

// The accordion is part of the grey box, so it has no lines or space of its own.
const ACCORDION = {
  item: { border: 0 },
  // The arrow starts below the help icon and has its width.
  control: { paddingInline: 0 },
  chevron: { width: 14, minWidth: 14, marginInlineStart: 0, marginInlineEnd: 6 },
  label: {
    paddingBlock: 4,
    fontSize: "var(--mantine-font-size-xs)",
    fontWeight: 500,
  },
  content: { paddingInline: 0, paddingBottom: 0 },
} as const;

function Examples() {
  return (
    <Paper bg="stone.1" p="sm">
      <Stack gap={6}>
        <Group gap={6}>
          <QuestionIcon size={14} aria-hidden />
          <Text size="sm" fw={500}>
            How to add guests
          </Text>
        </Group>
        <Code>
          <Highlighted parts={highlight(SAMPLE, new Set())} />
        </Code>
        <Code>
          <Highlighted parts={KEY} />
        </Code>
        <Accordion chevronPosition="left" styles={ACCORDION}>
          <Accordion.Item value="more">
            <Accordion.Control>More examples</Accordion.Control>
            <Accordion.Panel>
              <Stack gap={6}>
                {MORE_EXAMPLES.map(([example, text]) => (
                  <div key={example}>
                    <Code>
                      <Highlighted parts={highlight(example, new Set())} />
                    </Code>
                    <Text size="xs" c="dimmed">
                      {text}
                    </Text>
                  </div>
                ))}
              </Stack>
            </Accordion.Panel>
          </Accordion.Item>
        </Accordion>
      </Stack>
    </Paper>
  );
}

type Props = {
  tenantId: string;
  /** The place for the preview. `null` shows no preview. */
  previewSlot: HTMLElement | null;
  /** No value gives no button to hide this part. */
  onHide?: () => void;
  onAdded: () => void;
};

export function AddParties({ tenantId, previewSlot, onHide, onAdded }: Props) {
  const add = useAddParties(tenantId);
  const [text, setText] = useState("");
  // The line whose error the preview does not show, because the user types on it.
  const [hidden, setHidden] = useState<number | null>(null);
  const [cursor, setCursor] = useState(1);
  const box = useRef<HTMLTextAreaElement>(null);
  // `isPending` changes late, so a ref stops a second save.
  const saving = useRef(false);
  const lines = parseLines(text);

  function save() {
    if (saving.current) return;
    if (!canAdd(lines)) {
      setHidden(null);
      return;
    }
    saving.current = true;
    add.mutate(
      lines.map(({ name, tags, guests }) => ({ name, tags, address: null, guests })),
      {
        onSuccess: () => {
          setText("");
          onAdded();
          box.current?.focus();
        },
        onSettled: () => (saving.current = false),
      },
    );
  }

  function onChange(event: ChangeEvent<HTMLTextAreaElement>) {
    const { value, selectionStart } = event.currentTarget;
    const { inputType } = event.nativeEvent as InputEvent;
    setText(value);
    setHidden(typedLine(value, selectionStart, inputType));
    setCursor(lineAt(value, selectionStart));
    if (add.isError) add.reset();
  }

  // The error shows after the cursor goes to a different line.
  function onSelect(event: SyntheticEvent<HTMLTextAreaElement>) {
    const { value, selectionStart } = event.currentTarget;
    const line = lineAt(value, selectionStart);
    setHidden((old) => (old === line ? old : null));
    setCursor(line);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey)) return;
    event.preventDefault();
    save();
  }

  return (
    <Stack gap="sm">
      <div>
        <Group justify="space-between" wrap="nowrap">
          <Title order={4}>Add guests</Title>
          {onHide && (
            <Tooltip label="Hide">
              <ActionIcon variant="subtle" color="gray" aria-label="Hide" onClick={onHide}>
                <CaretLineLeftIcon />
              </ActionIcon>
            </Tooltip>
          )}
        </Group>
        <Text size="sm" c="dimmed">
          One line is one party: the people who get one invitation.
        </Text>
      </div>
      <HighlightedTextarea
        ref={box}
        errorLines={new Set(shownErrors(lines, hidden).map((item) => item.line))}
        aria-label="Guests, one party on each line"
        // Grey text that goes when the user types, so it cannot be saved.
        placeholder={"The Smiths #family: Jo, Sam, +1\nPriya Patel"}
        autosize
        minRows={6}
        maxRows={16}
        readOnly={add.isPending}
        error={shownErrors(lines, hidden).length > 0}
        value={text}
        onChange={onChange}
        onSelect={onSelect}
        onBlur={() => setHidden(null)}
        onKeyDown={onKeyDown}
      />
      {lines.length > 0 &&
        previewSlot &&
        createPortal(
          <PreviewCard
            lines={lines}
            hidden={hidden}
            cursor={cursor}
            saving={add.isPending}
            error={add.isError ? errorMessage(add.error) : null}
            onSave={save}
          />,
          previewSlot,
        )}
      <Examples />
    </Stack>
  );
}
