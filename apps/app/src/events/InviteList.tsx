import { Checkbox, Stack, Text } from "@mantine/core";
import { TagBadges } from "../guests/cells";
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
        <div key={row.id} className={`${classes.row} ${classes.person}`}>
          <Checkbox
            label={row.name}
            checked={selected.has(row.id)}
            onChange={() => onToggle(row)}
          />
          <TagBadges tags={row.tags} />
          <Text size="xs" c="dimmed" ta="right">
            {row.detail}
          </Text>
        </div>
      ))}
    </Stack>
  );
}
