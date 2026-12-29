import { Button, Group, ScrollArea, Stack, Table, Text, Textarea, TextInput } from "@mantine/core";
import { useRef, useState, type ClipboardEvent, type FormEvent } from "react";
import { errorMessage, useAddParties } from "../api";
import { AppAlert } from "../components/AppAlert";
import { guestCountText, partyCountText } from "./guestList";
import { hasManyLines, MAX_PARTIES, parseLines, type ParsedGuest } from "./parseParties";

function summary(guests: ParsedGuest[]): string {
  const list = guests.map(({ name, email, phone }) => {
    const contact = [email, phone].filter(Boolean).join(", ");
    return contact ? `${name} (${contact})` : name;
  });
  return `${guestCountText(guests.length)}: ${list.join(", ")}`;
}

export function AddParties({ tenantId }: { tenantId: string }) {
  const add = useAddParties(tenantId);
  const [line, setLine] = useState("");
  const [showError, setShowError] = useState(false);
  // `null` is the one-line mode.
  const [many, setMany] = useState<string | null>(null);
  const [focusLine, setFocusLine] = useState(false);
  // `isPending` changes late, so a ref stops a second save.
  const saving = useRef(false);

  function save(lines: ParsedGuest[][], onSuccess: () => void) {
    if (saving.current) return;
    saving.current = true;
    add.mutate(
      lines.map((guests) => ({ address: null, guests })),
      { onSuccess, onSettled: () => (saving.current = false) },
    );
  }

  function toOneLine() {
    add.reset();
    setMany(null);
    setLine("");
    setShowError(false);
    setFocusLine(true);
  }

  const alert = add.isError && (
    <AppAlert kind="error" title="Could not add the parties">
      {errorMessage(add.error)}
    </AppAlert>
  );

  if (many !== null) {
    const lines = parseLines(many);
    const tooMany = lines.length > MAX_PARTIES;
    const ready = lines.length > 0 && !tooMany && lines.every((item) => item.error === null);
    return (
      <Stack gap="sm">
        {alert}
        <Textarea
          label="Add many parties. One line is one party."
          autosize
          minRows={4}
          maxRows={10}
          autoFocus
          readOnly={add.isPending}
          value={many}
          onChange={(event) => setMany(event.currentTarget.value)}
        />
        {tooMany && (
          <Text size="sm" c="red">
            Add {MAX_PARTIES} parties or fewer at a time.
          </Text>
        )}
        <ScrollArea.Autosize mah={320}>
          <Table>
            <Table.Tbody>
              {lines.map((item) => (
                <Table.Tr key={item.line}>
                  <Table.Td w={48} c="dimmed">
                    {item.line}
                  </Table.Td>
                  <Table.Td>
                    {item.error === null ? (
                      summary(item.guests)
                    ) : (
                      <Text size="sm" c="red">
                        {item.error}
                      </Text>
                    )}
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </ScrollArea.Autosize>
        <Group>
          <Button
            disabled={!ready}
            loading={add.isPending}
            onClick={() =>
              save(
                lines.map((item) => item.guests),
                toOneLine,
              )
            }
          >
            {lines.length === 0 ? "Add parties" : `Add ${partyCountText(lines.length)}`}
          </Button>
          <Button variant="default" disabled={add.isPending} onClick={toOneLine}>
            Cancel
          </Button>
        </Group>
      </Stack>
    );
  }

  const parsed = parseLines(line)[0];

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!parsed) return;
    if (parsed.error !== null) {
      setShowError(true);
      return;
    }
    save([parsed.guests], () => setLine(""));
  }

  // A one-line field removes line breaks, so take a paste with many lines before it does.
  function onPaste(event: ClipboardEvent<HTMLInputElement>) {
    if (add.isPending) return;
    const { value, selectionStart, selectionEnd } = event.currentTarget;
    const next =
      value.slice(0, selectionStart ?? value.length) +
      event.clipboardData.getData("text") +
      value.slice(selectionEnd ?? value.length);
    if (!hasManyLines(next)) return;
    event.preventDefault();
    add.reset();
    setMany(next);
  }

  return (
    <form onSubmit={onSubmit}>
      <Stack gap="xs">
        {alert}
        <TextInput
          label="Add a party"
          placeholder="John Smith john@x.com, Amanda Smith"
          autoComplete="off"
          autoFocus={focusLine}
          readOnly={add.isPending}
          value={line}
          error={showError && parsed?.error}
          onChange={(event) => {
            setLine(event.currentTarget.value);
            setShowError(false);
          }}
          onPaste={onPaste}
        />
        {parsed && parsed.error === null && (
          <Text size="sm" c="dimmed">
            {summary(parsed.guests)}
          </Text>
        )}
      </Stack>
    </form>
  );
}
