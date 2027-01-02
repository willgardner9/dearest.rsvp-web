// The parts of a table row that the row in view and the row in edit both use.

import {
  ActionIcon,
  Badge,
  Group,
  Table,
  Text,
  Tooltip,
  Pill,
  type ComboboxRenderPillInput,
} from "@mantine/core";
import { useParams } from "@tanstack/react-router";
import { useParties } from "../api";
import { tagColor, tagOrder } from "./guestList";
import type { ReactNode } from "react";

/** One height for a row in view and in edit, so an edit does not move the other rows. */
export const ROW_HEIGHT = 36;

/**
 * The left space of a name. Level 1 is a guest with no party row, in line with the party
 * names. Level 2 is a guest of a party. A plus one is one level after its host.
 */
export const INDENT = [8, 36, 56, 76] as const;
export type Level = 0 | 1 | 2 | 3;

/** One part of the tree lines in front of a name. */
export type TreeLine = {
  /** The position of the vertical line from the left side of the cell. */
  x: number;
  /** `pass` goes to a later row. `branch` also turns to this name. `end` stops at it. */
  kind: "pass" | "branch" | "end";
};

/** The line from a party row to its guests, below the arrow of the party. */
export const PARTY_LINE = 19;
/** The line from a host to a plus one, below the start of the name of the host. */
export const hostLine = (hostLevel: Level) => INDENT[hostLevel] + 8;

const LINE = "1px solid var(--mantine-color-stone-3)";

// A line starts 1 px above the cell, so it also crosses the border of the row. A turn to a
// name is a box with a left side, a bottom side and one round corner.
const Lines = ({ lines, indent }: { lines: TreeLine[]; indent: Level }) =>
  lines.map(({ x, kind }) => (
    <span key={x} aria-hidden>
      {kind !== "end" && (
        <span style={{ position: "absolute", left: x, top: -1, bottom: 0, borderLeft: LINE }} />
      )}
      {kind !== "pass" && (
        <span
          style={{
            position: "absolute",
            left: x,
            top: -1,
            bottom: "50%",
            width: INDENT[indent] - x - 4,
            borderLeft: LINE,
            borderBottom: LINE,
            borderBottomLeftRadius: 6,
          }}
        />
      )}
    </span>
  ));

/** The colour of a tag in the text of the bulk add, which has no list of tags yet. */
export const TAG_COLOR = "wine";

/** The letters of a tag. The view changes the case only. The stored tag does not change. */
export const TAG_FONT = {
  fontFamily: "var(--mantine-font-family-monospace)",
  textTransform: "lowercase",
} as const;

/**
 * A tags field on one line. More tags scroll to the side. The left space and the pills
 * are the same as in the tags of a row in view.
 */
export const ONE_LINE_TAGS = {
  input: {
    paddingInlineStart: 6,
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

export const Cell = ({
  children,
  indent,
  lines,
}: {
  children?: ReactNode;
  indent?: Level;
  lines?: TreeLine[];
}) => (
  <Table.Td
    style={{
      position: lines ? "relative" : undefined,
      overflowWrap: "anywhere",
      paddingLeft: indent === undefined ? undefined : INDENT[indent],
    }}
  >
    {lines && <Lines lines={lines} indent={indent ?? 0} />}
    {children}
  </Table.Td>
);

/** The colour of each tag of the wedding in the address. */
function useTagColor() {
  const { tenantId } = useParams({ strict: false });
  const { data: parties } = useParties(tenantId ?? "");
  const order = tagOrder(parties ?? []);
  return (tag: string) => tagColor(tag, order);
}

const pillStyle = (color: string) => ({
  background: `var(--mantine-color-${color}-light)`,
  color: `var(--mantine-color-${color}-light-color)`,
  fontWeight: 700,
  ...TAG_FONT,
});

/** A tag in an input, with a button to remove it. For `renderPill` of a `TagsInput`. */
export function useTagPill() {
  const colorOf = useTagColor();
  return ({ value, onRemove, disabled }: ComboboxRenderPillInput) => (
    <Pill
      key={String(value)}
      withRemoveButton={!disabled}
      onRemove={onRemove}
      removeButtonProps={{ "aria-label": `Remove tag ${value}`, "aria-hidden": false }}
      styles={{ root: pillStyle(colorOf(String(value))) }}
    >
      {value}
    </Pill>
  );
}

export function TagBadges({ tags }: { tags: string[] }) {
  const colorOf = useTagColor();
  return (
    <Group gap={4} wrap="nowrap" style={{ overflow: "hidden" }}>
      {tags.map((tag) => (
        <Badge
          key={tag}
          size="sm"
          variant="light"
          color={colorOf(tag)}
          style={{ flex: "none", ...TAG_FONT }}
        >
          {tag}
        </Badge>
      ))}
    </Group>
  );
}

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
