import { Badge, Checkbox, Group, Stack, Text } from "@mantine/core";
import classes from "./InviteDrawer.module.css";
import type { PersonRow } from "./invites";

type Props = {
  rows: PersonRow[];
  selected: ReadonlySet<string>;
  onToggle: (row: PersonRow) => void;
};

/** One list of people. A tick selects a person for the button at the bottom. */
export function InviteList({ rows, selected, onToggle }: Props) {
  return (
    <Stack gap={0}>
      {rows.map((row) => (
        <Group key={row.id} className={classes.row} justify="space-between" wrap="nowrap">
          <Group gap="xs">
            <Checkbox
              label={row.name}
              checked={selected.has(row.id)}
              onChange={() => onToggle(row)}
            />
            {row.tags.map((tag) => (
              <Badge key={tag} variant="light" color="stone" size="sm" tt="none">
                #{tag}
              </Badge>
            ))}
          </Group>
          {row.detail && (
            <Text size="xs" c="dimmed" ta="right">
              {row.detail}
            </Text>
          )}
        </Group>
      ))}
    </Stack>
  );
}
