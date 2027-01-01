import { Badge, Button, Group, Paper, ScrollArea, Stack, Table, Text } from "@mantine/core";
import { useEffect, useRef } from "react";
import { AppAlert } from "../components/AppAlert";
import { Cell, PARTY_ROW_BG, PlusOneName, ROW_HEIGHT, TagBadges } from "./cells";
import { partyCountText } from "./guestList";
import { MAX_PARTIES, type ParsedLine } from "./parseParties";
import { canAdd, previewRows, shownErrors } from "./preview";

// More errors than this push the parties out of view.
const MAX_ERRORS = 5;

type Props = {
  lines: ParsedLine[];
  /** The line whose error does not show, because the user types on it. */
  hidden: number | null;
  cursor: number;
  saving: boolean;
  error: string | null;
  onSave: () => void;
};

/**
 * The typed parties as rows of the table. The dashed border, the faded rows and the label
 * show that they are not in the list.
 */
export function PreviewCard({ lines, hidden, cursor, saving, error, onSave }: Props) {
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
    <Paper p="md" withBorder style={{ borderStyle: "dashed", borderWidth: 2 }}>
      <Stack gap="sm">
        <Group justify="space-between">
          <Group gap="xs">
            <Badge color="yellow" variant="light">
              Not saved
            </Badge>
            <Text size="sm" fw={500}>
              Preview
            </Text>
          </Group>
          <Button size="sm" disabled={!canAdd(lines)} loading={saving} onClick={onSave}>
            Add {partyCountText(lines.length)}
          </Button>
        </Group>
        {error !== null && (
          <AppAlert kind="error" title="Could not add the parties">
            {error}
          </AppAlert>
        )}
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
        {parties.length > 0 && (
          <ScrollArea.Autosize mah={360} viewportRef={list}>
            <Table verticalSpacing={2} layout="fixed" opacity={0.7}>
              <Table.Tbody>
                {parties.flatMap((party) =>
                  previewRows(party).map((row, index) => (
                    <Table.Tr
                      key={`${party.line}-${index}`}
                      data-line={party.line}
                      h={ROW_HEIGHT}
                      bg={row.level === 0 ? PARTY_ROW_BG : undefined}
                    >
                      <Cell indent={row.level}>
                        {row.level === 2 ? (
                          <PlusOneName name={row.name} />
                        ) : (
                          <Text size="sm" fw={row.level === 0 ? 600 : undefined}>
                            {row.name}
                          </Text>
                        )}
                      </Cell>
                      <Cell>
                        <Text size="xs" c="dimmed">
                          {row.details}
                        </Text>
                      </Cell>
                      <Cell>
                        <TagBadges tags={row.tags} />
                      </Cell>
                    </Table.Tr>
                  )),
                )}
              </Table.Tbody>
            </Table>
          </ScrollArea.Autosize>
        )}
      </Stack>
    </Paper>
  );
}
