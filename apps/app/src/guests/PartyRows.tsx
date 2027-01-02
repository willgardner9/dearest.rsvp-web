import { ActionIcon, Button, Group, Menu, Popover, Stack, Table, Text } from "@mantine/core";
import {
  CaretDownIcon,
  CaretRightIcon,
  DotsThreeIcon,
  PencilSimpleIcon,
  TrashIcon,
  UserPlusIcon,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { errorMessage, type Guest, type Party, type PartyChange, type PlusOne } from "../api";
import { guestsIn, isFlat, partyTitle, removeQuestion } from "./guestList";
import {
  without,
  withEdit,
  withNewGuest,
  withNewPlusOne,
  withParty,
  withTags,
  type GuestFields,
  type PartyFields,
} from "./partyForm";
import {
  Cell,
  hostLine,
  PARTY_LINE,
  PlusOneMark,
  PlusOneName,
  ROW_HEIGHT,
  type Level,
  type TreeLine,
} from "./cells";
import { CopyLink } from "./CopyLink";
import { EditRow, NO_GUEST } from "./EditRow";
import { TagCell } from "./TagCell";

/** `row` is `party`, `flat`, `new`, or the ID of a guest or a plus one. */
export type RowEdit = { partyId: string; row: string };
/** `target` is `party`, or the ID of a guest or a plus one. */
export type Confirm = { partyId: string; target: string };

const COLUMNS = 4;

const fieldsOf = ({ name, email, phone, tags }: Guest | PlusOne): GuestFields => ({
  name: name ?? "",
  email: email ?? "",
  phone: phone ?? "",
  tags,
});

const partyFieldsOf = ({ name, tags, address }: Party): PartyFields => ({
  name: name ?? "",
  tags,
  address: address ?? "",
});

const contactText = ({ email, phone }: Guest | PlusOne) =>
  [email, phone].filter(Boolean).join(", ");

type RowProps = {
  name: ReactNode;
  details: ReactNode;
  tags: ReactNode;
  actions: ReactNode;
  indent?: Level;
  lines?: TreeLine[];
  /** A click on the row starts its edit. No `onClick` while a different action must end. */
  onClick?: () => void;
};

// The menu has `Edit` for the keyboard. A click on a button keeps its own action. The menu
// and the question are outside the row in the page, but their clicks also come here.
function Row({ name, details, tags, actions, indent = 0, lines, onClick }: RowProps) {
  return (
    <Table.Tr
      h={ROW_HEIGHT}
      style={{ cursor: onClick ? "pointer" : undefined }}
      onClick={(click) => {
        const target = click.target as Element;
        if (click.currentTarget.contains(target) && !target.closest("button")) onClick?.();
      }}
    >
      <Cell indent={indent} lines={lines}>
        {name}
      </Cell>
      <Cell>
        <Text size="xs" c="dimmed">
          {details}
        </Text>
      </Cell>
      <Cell>{tags}</Cell>
      <Cell>{actions}</Cell>
    </Table.Tr>
  );
}

export type PartyRowsProps = {
  party: Party;
  open: boolean;
  /** The row of this party that is in edit. */
  editing: string | null;
  confirming: string | null;
  /** A row is in edit or a save runs, so the other actions must wait. */
  locked: boolean;
  saving: boolean;
  saveError: unknown;
  removeError: unknown;
  allTags: string[];
  /** `undefined` while the site loads, `null` with no site. */
  siteSlug: string | null | undefined;
  onToggle: () => void;
  onEdit: (row: string | null) => void;
  onConfirm: (target: string | null) => void;
  /** The change goes on the party as it is in the API at the time of the save. */
  onSave: (change: PartyChange) => void;
  onDelete: () => void;
};

export function PartyRows(props: PartyRowsProps) {
  const { party, editing, locked, saving } = props;
  const flat = isFlat(party);
  const lastHost = party.guests.length === 1;

  const form = {
    allTags: props.allTags,
    saving,
    onCancel: () => props.onEdit(null),
  };

  // Each row has one menu. The question shows above it, so the row does not change its size.
  function actions(target: string, name: string, items: ReactNode) {
    const asked = props.confirming === target;
    return (
      <Popover opened={asked} position="bottom-end" shadow="md" withArrow trapFocus>
        <Popover.Target>
          <Group justify="flex-end" wrap="nowrap">
            <Menu position="bottom-end" shadow="md" withinPortal>
              <Menu.Target>
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  aria-label={`Actions for ${name}`}
                  disabled={locked}
                >
                  <DotsThreeIcon weight="bold" />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>{items}</Menu.Dropdown>
            </Menu>
          </Group>
        </Popover.Target>
        <Popover.Dropdown>
          {asked && (
            <Stack gap="xs">
              <Text size="sm">
                {target === "party" ? "Delete this party?" : removeQuestion(party, target)}
              </Text>
              <Group gap="xs" justify="flex-end">
                <Button
                  size="compact-xs"
                  variant="default"
                  disabled={saving}
                  onClick={() => props.onConfirm(null)}
                >
                  No
                </Button>
                <Button
                  size="compact-xs"
                  color="red"
                  loading={saving}
                  onClick={() =>
                    target === "party"
                      ? props.onDelete()
                      : props.onSave((body) => without(body, target))
                  }
                >
                  {target === "party" ? "Yes, delete" : "Yes, remove"}
                </Button>
              </Group>
            </Stack>
          )}
        </Popover.Dropdown>
      </Popover>
    );
  }

  const tagCell = (target: string, name: string, tags: string[]) => (
    <TagCell
      name={name}
      tags={tags}
      editing={editing === `tags:${target}`}
      locked={locked}
      saving={saving}
      allTags={props.allTags}
      onEdit={() => props.onEdit(`tags:${target}`)}
      onCancel={() => props.onEdit(null)}
      onSave={(next) => props.onSave((body) => withTags(body, target, next))}
    />
  );

  const rowClick = (row: string) => (locked ? undefined : () => props.onEdit(row));
  const edit = (row: string) => (
    <Menu.Item leftSection={<PencilSimpleIcon />} onClick={() => props.onEdit(row)}>
      Edit
    </Menu.Item>
  );
  const addGuest = (
    <Menu.Item leftSection={<UserPlusIcon />} onClick={() => props.onEdit("new")}>
      Add guest
    </Menu.Item>
  );
  const addPlusOne = (hostId: string) => (
    <Menu.Item
      leftSection={<PlusOneMark />}
      onClick={() => props.onSave((body) => withNewPlusOne(body, hostId))}
    >
      Add plus one
    </Menu.Item>
  );
  const copyLink = <CopyLink siteSlug={props.siteSlug} token={party.invite_token} />;
  const deleteParty = (
    <Menu.Item color="red" leftSection={<TrashIcon />} onClick={() => props.onConfirm("party")}>
      Delete party
    </Menu.Item>
  );
  const remove = (id: string) => (
    <Menu.Item color="red" leftSection={<TrashIcon />} onClick={() => props.onConfirm(id)}>
      Remove
    </Menu.Item>
  );

  // The rows are one list with a key for each row. A party can change between flat and
  // not flat during an edit, and the form must then keep its typed text.
  const rows: ReactNode[] = [];
  // The tree lines show which rows are in this party. A flat party has no party row.
  const level: Level = flat ? 1 : 2;
  const plusOneLevel: Level = flat ? 2 : 3;
  const adding = editing === "new";
  const Caret = props.open ? CaretDownIcon : CaretRightIcon;

  if (editing === "party") {
    rows.push(
      <EditRow
        {...form}
        key="party"
        indent={0}
        party={partyFieldsOf(party)}
        onSave={(_, fields) => props.onSave((body) => withParty(body, fields))}
      />,
    );
  } else if (!flat) {
    rows.push(
      <Row
        key="party"
        onClick={rowClick("party")}
        name={
          <Group gap={4} wrap="nowrap">
            <ActionIcon
              variant="subtle"
              size="sm"
              aria-label={props.open ? "Close the party" : "Open the party"}
              aria-expanded={props.open}
              // A closed party would hide the row in edit.
              disabled={editing !== null}
              onClick={props.onToggle}
            >
              <Caret />
            </ActionIcon>
            <Text size="sm" fw={600}>
              {partyTitle(party)} ({guestsIn(party)})
            </Text>
          </Group>
        }
        details={party.address}
        tags={tagCell("party", partyTitle(party), party.tags)}
        actions={actions(
          "party",
          partyTitle(party),
          <>
            {edit("party")}
            {addGuest}
            {copyLink}
            {deleteParty}
          </>,
        )}
      />,
    );
  }

  party.guests.forEach((guest, index) => {
    if (!flat && !props.open) return;
    const lastGuest = index === party.guests.length - 1 && !adding;
    const guestLines: TreeLine[] | undefined = flat
      ? undefined
      : [{ x: PARTY_LINE, kind: lastGuest ? "end" : "branch" }];
    // The edit of a flat row also has the fields of the party.
    const withPartyFields = editing === "flat" && index === 0;
    if (withPartyFields || editing === guest.id) {
      const fields = fieldsOf(guest);
      // A flat row shows the party tags and the guest tags as one list.
      const tags = withPartyFields ? [...new Set([...party.tags, ...fields.tags])] : fields.tags;
      rows.push(
        <EditRow
          {...form}
          key={guest.id}
          indent={level}
          lines={guestLines}
          guest={{ ...fields, tags }}
          party={withPartyFields ? partyFieldsOf(party) : undefined}
          onSave={(guestFields, partyFields, shown) => {
            const typed = { guest: guestFields, party: partyFields };
            props.onSave((body) => withEdit(body, guest.id, shown, typed));
          }}
        />,
      );
    } else if (flat) {
      rows.push(
        <Row
          key={guest.id}
          onClick={rowClick("flat")}
          indent={level}
          lines={guestLines}
          name={<Text size="sm">{guest.name}</Text>}
          details={[contactText(guest), party.address].filter(Boolean).join(" · ")}
          tags={tagCell("flat", guest.name, [...new Set([...party.tags, ...guest.tags])])}
          actions={actions(
            "party",
            guest.name,
            <>
              {edit("flat")}
              {addGuest}
              {addPlusOne(guest.id)}
              {copyLink}
              {deleteParty}
            </>,
          )}
        />,
      );
    } else {
      rows.push(
        <Row
          key={guest.id}
          onClick={rowClick(guest.id)}
          indent={level}
          lines={guestLines}
          name={<Text size="sm">{guest.name}</Text>}
          details={contactText(guest)}
          tags={tagCell(guest.id, guest.name, guest.tags)}
          actions={actions(
            guest.id,
            guest.name,
            <>
              {edit(guest.id)}
              {addPlusOne(guest.id)}
              {!lastHost && remove(guest.id)}
            </>,
          )}
        />,
      );
    }

    guest.plus_ones.forEach((plusOne, plusOneIndex) => {
      // The new guest of a flat party goes below the plus ones, on the same line.
      const lastPlusOne = plusOneIndex === guest.plus_ones.length - 1 && !(flat && adding);
      const lines: TreeLine[] = [{ x: hostLine(level), kind: lastPlusOne ? "end" : "branch" }];
      if (!flat && !lastGuest) lines.unshift({ x: PARTY_LINE, kind: "pass" });
      rows.push(
        editing === plusOne.id ? (
          <EditRow
            {...form}
            key={plusOne.id}
            indent={plusOneLevel}
            lines={lines}
            plusOne
            nameRequired={false}
            guest={fieldsOf(plusOne)}
            onSave={(fields, partyFields, shown) => {
              const typed = { guest: fields, party: partyFields };
              props.onSave((body) => withEdit(body, plusOne.id, shown, typed));
            }}
          />
        ) : (
          <Row
            key={plusOne.id}
            onClick={rowClick(plusOne.id)}
            indent={plusOneLevel}
            lines={lines}
            name={<PlusOneName name={plusOne.name} />}
            details={contactText(plusOne)}
            tags={tagCell(plusOne.id, plusOne.name ?? "the TBC guest", plusOne.tags)}
            actions={actions(
              plusOne.id,
              plusOne.name ?? "the TBC guest",
              <>
                {edit(plusOne.id)}
                {remove(plusOne.id)}
              </>,
            )}
          />
        ),
      );
    });
  });

  if (editing === "new") {
    rows.push(
      <EditRow
        {...form}
        key="new"
        indent={2}
        lines={[{ x: flat ? hostLine(1) : PARTY_LINE, kind: "end" }]}
        guest={NO_GUEST}
        onSave={(guest) => props.onSave((body) => withNewGuest(body, guest))}
      />,
    );
  }

  const error = props.removeError ?? props.saveError;
  if (error != null) {
    rows.push(
      <Table.Tr key="error">
        <Table.Td colSpan={COLUMNS}>
          <Text size="sm" c="red" role="alert">
            Could not save the party. {errorMessage(error)}
          </Text>
        </Table.Td>
      </Table.Tr>,
    );
  }

  return <>{rows}</>;
}
