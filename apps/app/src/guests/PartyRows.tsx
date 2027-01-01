import { ActionIcon, Badge, Button, Group, Popover, Stack, Table, Text } from "@mantine/core";
import {
  CaretDownIcon,
  CaretRightIcon,
  PencilSimpleIcon,
  TrashIcon,
  UserPlusIcon,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { errorMessage, type Guest, type Party, type PlusOne, type UpdatePartyBody } from "../api";
import { guestsIn, isFlat, partyTitle, removeQuestion } from "./guestList";
import {
  toBody,
  without,
  withGuest,
  withNewGuest,
  withNewPlusOne,
  withParty,
  withTags,
  type GuestFields,
  type PartyFields,
} from "./partyForm";
import { Cell, IconAction, PlusOneMark, ROW_HEIGHT } from "./cells";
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
  indent?: number;
};

function Row({ name, details, tags, actions, indent = 0 }: RowProps) {
  return (
    <Table.Tr h={ROW_HEIGHT}>
      <Cell indent={indent}>{name}</Cell>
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
  onToggle: () => void;
  onEdit: (row: string | null) => void;
  onConfirm: (target: string | null) => void;
  onSave: (body: UpdatePartyBody) => void;
  onDelete: () => void;
};

export function PartyRows(props: PartyRowsProps) {
  const { party, editing, locked, saving } = props;
  const flat = isFlat(party);
  const lastHost = party.guests.length === 1;
  const body = () => toBody(party);

  const form = {
    allTags: props.allTags,
    saving,
    onCancel: () => props.onEdit(null),
  };

  // The question shows above the row, so the row does not change its size.
  function actions(target: string, buttons: ReactNode) {
    const asked = props.confirming === target;
    return (
      <Popover opened={asked} position="bottom-end" shadow="md" withArrow trapFocus>
        <Popover.Target>
          <Group gap={2} justify="flex-end" wrap="nowrap">
            {buttons}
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
                    target === "party" ? props.onDelete() : props.onSave(without(body(), target))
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
      onSave={(next) => props.onSave(withTags(body(), target, next))}
    />
  );

  const edit = (row: string) => (
    <IconAction label="Edit" disabled={locked} onClick={() => props.onEdit(row)}>
      <PencilSimpleIcon />
    </IconAction>
  );
  const addGuest = (
    <IconAction label="Add guest" disabled={locked} onClick={() => props.onEdit("new")}>
      <UserPlusIcon />
    </IconAction>
  );
  const addPlusOne = (hostId: string) => (
    <IconAction
      label="Add plus one"
      disabled={locked}
      onClick={() => props.onSave(withNewPlusOne(body(), hostId))}
    >
      <PlusOneMark />
    </IconAction>
  );
  const deleteParty = (
    <IconAction
      label="Delete"
      color="red"
      disabled={locked}
      onClick={() => props.onConfirm("party")}
    >
      <TrashIcon />
    </IconAction>
  );
  const remove = (id: string) => (
    <IconAction label="Remove" color="red" disabled={locked} onClick={() => props.onConfirm(id)}>
      <TrashIcon />
    </IconAction>
  );

  // The rows are one list with a key for each row. A party can change between flat and
  // not flat during an edit, and the form must then keep its typed text.
  const rows: ReactNode[] = [];
  const Caret = props.open ? CaretDownIcon : CaretRightIcon;

  if (editing === "party") {
    rows.push(
      <EditRow
        {...form}
        key="party"
        indent={0}
        party={partyFieldsOf(party)}
        onSave={(_, fields) => props.onSave(withParty(body(), fields))}
      />,
    );
  } else if (!flat) {
    rows.push(
      <Row
        key="party"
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
          <>
            {edit("party")}
            {addGuest}
            {deleteParty}
          </>,
        )}
      />,
    );
  }

  party.guests.forEach((guest, index) => {
    if (!flat && !props.open) return;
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
          indent={1}
          guest={{ ...fields, tags }}
          party={withPartyFields ? partyFieldsOf(party) : undefined}
          onSave={(guestFields, partyFields) => {
            const changed = withGuest(body(), guest.id, guestFields);
            props.onSave(
              withPartyFields ? withParty(changed, { ...partyFields, tags: [] }) : changed,
            );
          }}
        />,
      );
    } else if (flat) {
      rows.push(
        <Row
          key={guest.id}
          indent={1}
          name={<Text size="sm">{guest.name}</Text>}
          details={[contactText(guest), party.address].filter(Boolean).join(" · ")}
          tags={tagCell("flat", guest.name, [...new Set([...party.tags, ...guest.tags])])}
          actions={actions(
            "party",
            <>
              {edit("flat")}
              {addGuest}
              {addPlusOne(guest.id)}
              {deleteParty}
            </>,
          )}
        />,
      );
    } else {
      rows.push(
        <Row
          key={guest.id}
          indent={1}
          name={<Text size="sm">{guest.name}</Text>}
          details={contactText(guest)}
          tags={tagCell(guest.id, guest.name, guest.tags)}
          actions={actions(
            guest.id,
            <>
              {edit(guest.id)}
              {addPlusOne(guest.id)}
              {!lastHost && remove(guest.id)}
            </>,
          )}
        />,
      );
    }

    for (const plusOne of guest.plus_ones) {
      rows.push(
        editing === plusOne.id ? (
          <EditRow
            {...form}
            key={plusOne.id}
            indent={2}
            plusOne
            nameRequired={false}
            guest={fieldsOf(plusOne)}
            onSave={(fields) => props.onSave(withGuest(body(), plusOne.id, fields))}
          />
        ) : (
          <Row
            key={plusOne.id}
            indent={2}
            name={
              <Group gap={6} wrap="nowrap">
                <Badge size="sm" variant="outline">
                  +1
                </Badge>
                <Text size="sm" c={plusOne.name === null ? "dimmed" : undefined}>
                  {plusOne.name ?? "TBC"}
                </Text>
              </Group>
            }
            details={contactText(plusOne)}
            tags={tagCell(plusOne.id, plusOne.name ?? "the TBC guest", plusOne.tags)}
            actions={actions(
              plusOne.id,
              <>
                {edit(plusOne.id)}
                {remove(plusOne.id)}
              </>,
            )}
          />
        ),
      );
    }
  });

  if (editing === "new") {
    rows.push(
      <EditRow
        {...form}
        key="new"
        indent={1}
        guest={NO_GUEST}
        onSave={(guest) => props.onSave(withNewGuest(body(), guest))}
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
