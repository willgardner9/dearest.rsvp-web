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
import { canAdd, lineAt, shownLines, typedLine } from "./preview";

const EXAMPLES = [
  ["Priya Patel", "One guest"],
  ["John Smith, Amanda Smith", "Two guests, one party"],
  ["Sam Lee sam@example.com 07700 900123", "With email and phone"],
] as const;

function Guest({ name, email, phone }: ParsedGuest) {
  const contact = [email, phone].filter(Boolean).join(", ");
  return (
    <Group gap={6} wrap="wrap">
      <Badge variant="light" tt="none" size="lg" maw="100%">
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

function Preview({ lines, hidden }: { lines: ParsedLine[]; hidden: number | null }) {
  return (
    <Paper bg="stone.1" p="md">
      {lines.length === 0 ? (
        <Stack gap="sm">
          <Text size="sm" fw={500}>
            Examples
          </Text>
          {EXAMPLES.map(([example, text]) => (
            <div key={example}>
              <Code>{example}</Code>
              <Text size="xs" c="dimmed">
                {text}
              </Text>
            </div>
          ))}
        </Stack>
      ) : (
        <Stack gap="sm">
          <Text size="sm" fw={500}>
            Preview: {partyCountText(lines.length)}
          </Text>
          {lines.length > MAX_PARTIES && (
            <Text size="sm" c="red">
              Add {MAX_PARTIES} parties or fewer at a time.
            </Text>
          )}
          <ScrollArea.Autosize mah={360}>
            <Stack gap="xs" style={{ overflowWrap: "anywhere" }}>
              {shownLines(lines, hidden).map((item, index) => (
                <Fragment key={item.line}>
                  {index > 0 && <Divider />}
                  {item.error === null ? (
                    <Group gap="sm">
                      {item.guests.map((guest, position) => (
                        <Guest key={position} {...guest} />
                      ))}
                    </Group>
                  ) : (
                    <Text size="sm" c="red">
                      Line {item.line}: {item.error}
                    </Text>
                  )}
                </Fragment>
              ))}
            </Stack>
          </ScrollArea.Autosize>
        </Stack>
      )}
    </Paper>
  );
}

export function AddParties({ tenantId }: { tenantId: string }) {
  const add = useAddParties(tenantId);
  const [text, setText] = useState("");
  // The line whose error the preview does not show, because the user types on it.
  const [hidden, setHidden] = useState<number | null>(null);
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
    if (add.isError) add.reset();
  }

  // The error shows after the cursor goes to a different line.
  function onSelect(event: SyntheticEvent<HTMLTextAreaElement>) {
    const { value, selectionStart } = event.currentTarget;
    const line = lineAt(value, selectionStart);
    setHidden((old) => (old === line ? old : null));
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
          value={text}
          onChange={onChange}
          onSelect={onSelect}
          onBlur={() => setHidden(null)}
          onKeyDown={onKeyDown}
        />
        <Preview lines={lines} hidden={hidden} />
      </SimpleGrid>
      <Group justify="flex-end">
        <Button disabled={!canAdd(lines)} loading={add.isPending} onClick={save}>
          {lines.length === 0 ? "Add parties" : `Add ${partyCountText(lines.length)}`}
        </Button>
      </Group>
    </Stack>
  );
}
