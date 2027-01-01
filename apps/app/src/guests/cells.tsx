// The parts of a table row that the row in view and the row in edit both use.

import { ActionIcon, Badge, Group, Table, Text, Tooltip } from "@mantine/core";
import type { ReactNode } from "react";

/** One height for a row in view and in edit, so an edit does not move the other rows. */
export const ROW_HEIGHT = 36;

/** The colour of the row of a party, which is the header of its guests. */
export const PARTY_ROW_BG = "stone.1";

export const INDENT = (level: number) => 8 + level * 28;

/** A tags field on one line. More tags scroll to the side. */
export const ONE_LINE_TAGS = {
  input: {
    display: "flex",
    alignItems: "center",
    height: 30,
    minHeight: 30,
    paddingTop: 0,
    paddingBottom: 0,
    overflow: "hidden",
  },
  pillsList: {
    flex: 1,
    minWidth: 0,
    flexWrap: "nowrap",
    overflowX: "auto",
    scrollbarWidth: "none",
  },
} as const;

export function IconAction({
  label,
  color,
  disabled,
  loading,
  submit,
  onClick,
  children,
}: {
  label: string;
  color?: string;
  disabled?: boolean;
  loading?: boolean;
  submit?: boolean;
  onClick?: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip label={label} openDelay={300}>
      <ActionIcon
        type={submit ? "submit" : "button"}
        variant="subtle"
        color={color}
        aria-label={label}
        disabled={disabled}
        loading={loading}
        onClick={onClick}
      >
        {children}
      </ActionIcon>
    </Tooltip>
  );
}

export const PlusOneMark = () => (
  <Text span size="xs" fw={700}>
    +1
  </Text>
);

export const Cell = ({ children, indent }: { children?: ReactNode; indent?: number }) => (
  <Table.Td
    style={{
      overflowWrap: "anywhere",
      paddingLeft: indent === undefined ? undefined : INDENT(indent),
    }}
  >
    {children}
  </Table.Td>
);

/** The colour of a tag, the same in the input, the preview and the table. */
export const TAG_COLOR = "teal";

export const TagBadges = ({ tags }: { tags: string[] }) => (
  <Group gap={4} wrap="nowrap" style={{ overflow: "hidden" }}>
    {tags.map((tag) => (
      <Badge
        key={tag}
        size="sm"
        variant="light"
        color={TAG_COLOR}
        tt="none"
        style={{ flex: "none" }}
      >
        {tag}
      </Badge>
    ))}
  </Group>
);

export const PlusOneName = ({ name }: { name: string | null }) => (
  <Group gap={6} wrap="nowrap">
    <Badge size="sm" variant="outline" color="orange">
      +1
    </Badge>
    <Text size="sm" c={name === null ? "dimmed" : undefined}>
      {name ?? "TBC"}
    </Text>
  </Group>
);
