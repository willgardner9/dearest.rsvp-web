import { ActionIcon, Badge, Button, Group, Table, Text } from "@mantine/core";
import { CaretDownIcon, CaretRightIcon } from "@phosphor-icons/react";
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
import { NO_GUEST, RowForm } from "./RowForms";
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
    <Table.Tr>
      <Table.Td style={{ overflowWrap: "anywhere", paddingLeft: 8 + indent * 28 }}>{name}</Table.Td>
      <Table.Td style={{ overflowWrap: "anywhere" }}>
        <Text size="xs" c="dimmed">
          {details}
        </Text>
      </Table.Td>
      <Table.Td>{tags}</Table.Td>
      <Table.Td>{actions}</Table.Td>
    </Table.Tr>
  );
}

const FullRow = ({ children }: { children: ReactNode }) => (
  <Table.Tr>
    <Table.Td colSpan={COLUMNS}>{children}</Table.Td>
  </Table.Tr>
);

function Action({
  label,
  disabled,
  color,
  onClick,
}: {
  label: string;
  disabled: boolean;
  color?: string;
  onClick: () => void;
}) {
  return (
    <Button size="compact-xs" variant="subtle" color={color} disabled={disabled} onClick={onClick}>
      {label}
    </Button>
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
    error: props.saveError,
    onCancel: () => props.onEdit(null),
  };

  /** The actions of a row, or the question before a delete or a remove. */
  function actions(target: string, buttons: ReactNode) {
    if (props.confirming !== target) {
      return (
        <Group gap={2} justify="flex-end" wrap="nowrap">
          {buttons}
        </Group>
      );
    }
    return (
      <Group gap="xs" justify="flex-end">
        <Text size="sm">
          {target === "party" ? "Delete this party?" : removeQuestion(party, target)}
        </Text>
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
        <Button
          size="compact-xs"
          variant="default"
          disabled={saving}
          onClick={() => props.onConfirm(null)}
        >
          No
        </Button>
      </Group>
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
    <Action label="Edit" disabled={locked} onClick={() => props.onEdit(row)} />
  );
  const addGuest = (
    <Action label="Add guest" disabled={locked} onClick={() => props.onEdit("new")} />
  );
  const addPlusOne = (hostId: string) => (
    <Action
      label="Add plus one"
      disabled={locked}
      onClick={() => props.onSave(withNewPlusOne(body(), hostId))}
    />
  );
  const deleteParty = (
    <Action label="Delete" color="red" disabled={locked} onClick={() => props.onConfirm("party")} />
  );
  const remove = (id: string) => (
    <Action label="Remove" color="red" disabled={locked} onClick={() => props.onConfirm(id)} />
  );

  // The rows are one list with a key for each row. A party can change between flat and
  // not flat during an edit, and the form must then keep its typed text.
  const rows: ReactNode[] = [];
  const Caret = props.open ? CaretDownIcon : CaretRightIcon;

  if (editing === "party") {
    rows.push(
      <FullRow key="party">
        <RowForm
          {...form}
          party={partyFieldsOf(party)}
          onSave={(_, fields) => props.onSave(withParty(body(), fields))}
        />
      </FullRow>,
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
      rows.push(
        <FullRow key={guest.id}>
          <RowForm
            {...form}
            guest={fieldsOf(guest)}
            party={withPartyFields ? partyFieldsOf(party) : undefined}
            onSave={(guestFields, partyFields) => {
              const changed = withGuest(body(), guest.id, guestFields);
              props.onSave(withPartyFields ? withParty(changed, partyFields) : changed);
            }}
          />
        </FullRow>,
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
          <FullRow key={plusOne.id}>
            <RowForm
              {...form}
              nameRequired={false}
              guest={fieldsOf(plusOne)}
              onSave={(fields) => props.onSave(withGuest(body(), plusOne.id, fields))}
            />
          </FullRow>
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
      <FullRow key="new">
        <RowForm
          {...form}
          guest={NO_GUEST}
          onSave={(guest) => props.onSave(withNewGuest(body(), guest))}
        />
      </FullRow>,
    );
  }

  const error =
    props.removeError ?? (editing === null || editing.startsWith("tags:") ? props.saveError : null);
  if (error != null) {
    rows.push(
      <FullRow key="error">
        <Text size="sm" c="red">
          {errorMessage(error)}
        </Text>
      </FullRow>,
    );
  }

  return <>{rows}</>;
}
