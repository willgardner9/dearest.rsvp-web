import {
  Badge,
  Button,
  Code,
  Divider,
  Group,
  Paper,
  ScrollArea,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  Title,
} from "@mantine/core";
import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type SyntheticEvent,
} from "react";
import { errorMessage, useAddParties } from "../api";
import { AppAlert } from "../components/AppAlert";
import { partyCountText } from "./guestList";
import { MAX_PARTIES, parseLines, type ParsedGuest, type ParsedLine } from "./parseParties";
import { canAdd, lineAt, shownErrors, typedLine } from "./preview";

const EXAMPLES = [
  ["Priya Patel", "One guest"],
  ["John Smith, Amanda Smith", "Two guests, one party"],
  ["Sam Lee sam@example.com 07700 900123", "With email and phone"],
] as const;

// More errors than this push the parties out of view.
const MAX_ERRORS = 5;

function Guest({ name, email, phone }: ParsedGuest) {
  const contact = [email, phone].filter(Boolean).join(", ");
  return (
    <Group gap={6} wrap="wrap">
      <Badge
        variant="light"
        tt="none"
        size="lg"
        maw="100%"
        h="auto"
        mih={26}
        styles={{ label: { whiteSpace: "normal" } }}
      >
        {name}
      </Badge>
      {contact && (
        <Text size="xs" c="dimmed">
          {contact}
        </Text>
      )}
    </Group>
  );
}

type PreviewProps = { lines: ParsedLine[]; hidden: number | null; cursor: number };

function Preview({ lines, hidden, cursor }: PreviewProps) {
  const list = useRef<HTMLDivElement>(null);
  const errors = shownErrors(lines, hidden);
  const parties = lines.filter((item) => item.error === null);

  // Keep the party of the cursor line in view. This does not scroll the page.
  useEffect(() => {
    const view = list.current;
    const row = view?.querySelector<HTMLElement>(`[data-line="${cursor}"]`);
    if (!view || !row) return;
    const box = view.getBoundingClientRect();
    const { top, bottom } = row.getBoundingClientRect();
    if (top < box.top) view.scrollTop -= box.top - top;
    else if (bottom > box.bottom) view.scrollTop += bottom - box.bottom;
  }, [lines, cursor]);

  return (
    <Paper bg="stone.1" p="md">
      <Stack gap="sm">
        <Text size="sm" fw={500}>
          {lines.length === 0 ? "Examples" : `Preview: ${partyCountText(lines.length)}`}
        </Text>
        {/* The errors stay above the list, so a long list cannot hide them. */}
        <div aria-live="polite">
          {lines.length > MAX_PARTIES && (
            <Text size="sm" c="red">
              Add {MAX_PARTIES} parties or fewer at a time.
            </Text>
          )}
          {errors.slice(0, MAX_ERRORS).map((item) => (
            <Text key={item.line} size="sm" c="red" style={{ overflowWrap: "anywhere" }}>
              Line {item.line}: {item.error}
            </Text>
          ))}
          {errors.length > MAX_ERRORS && (
            <Text size="sm" c="red">
              More lines with errors: {errors.length - MAX_ERRORS}
            </Text>
          )}
        </div>
        {lines.length === 0 ? (
          EXAMPLES.map(([example, text]) => (
            <div key={example}>
              <Code>{example}</Code>
              <Text size="xs" c="dimmed">
                {text}
              </Text>
            </div>
          ))
        ) : (
          <ScrollArea.Autosize mah={360} viewportRef={list}>
            <Stack gap="xs" style={{ overflowWrap: "anywhere" }}>
              {parties.map((item, index) => (
                <Fragment key={item.line}>
                  {index > 0 && <Divider />}
                  <Group gap="sm" data-line={item.line}>
                    {item.guests.map((guest, position) => (
                      <Guest key={position} {...guest} />
                    ))}
                  </Group>
                </Fragment>
              ))}
            </Stack>
          </ScrollArea.Autosize>
        )}
      </Stack>
    </Paper>
  );
}

export function AddParties({ tenantId }: { tenantId: string }) {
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
      lines.map(({ guests }) => ({ address: null, guests })),
      {
        onSuccess: () => {
          setText("");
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
      {add.isError && (
        <AppAlert kind="error" title="Could not add the parties">
          {errorMessage(add.error)}
        </AppAlert>
      )}
      <div>
        <Title order={4}>Add guests</Title>
        <Text size="sm" c="dimmed">
          One line is one party: the people who get one invitation.
        </Text>
      </div>
      <SimpleGrid cols={{ base: 1, sm: 2 }}>
        <Textarea
          ref={box}
          aria-label="Guests, one party on each line"
          description="Put a comma between guests. You can paste a list."
          inputWrapperOrder={["label", "input", "description", "error"]}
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
        <Preview lines={lines} hidden={hidden} cursor={cursor} />
      </SimpleGrid>
      <Group justify="flex-end">
        <Button disabled={!canAdd(lines)} loading={add.isPending} onClick={save}>
          {lines.length === 0 ? "Add parties" : `Add ${partyCountText(lines.length)}`}
        </Button>
      </Group>
    </Stack>
  );
}
