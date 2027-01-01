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
  type GuestFields,
  type PartyFields,
} from "./partyForm";
import { NO_GUEST, RowForm } from "./RowForms";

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

const Tags = ({ tags }: { tags: string[] }) => (
  <Group gap={4}>
    {tags.map((tag) => (
      <Badge key={tag} size="sm" variant="light" tt="none">
        {tag}
      </Badge>
    ))}
  </Group>
);

const contactText = ({ email, phone }: Guest | PlusOne) =>
  [email, phone].filter(Boolean).join(", ");

type RowProps = {
  name: ReactNode;
  details: ReactNode;
  tags: string[];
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
      <Table.Td>
        <Tags tags={tags} />
      </Table.Td>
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

  const error = props.removeError ?? (editing === null ? props.saveError : null);
  const errorRow = error != null && (
    <FullRow>
      <Text size="sm" c="red">
        {errorMessage(error)}
      </Text>
    </FullRow>
  );

  const newRow = editing === "new" && (
    <FullRow>
      <RowForm
        {...form}
        guest={NO_GUEST}
        onSave={(guest) => props.onSave(withNewGuest(body(), guest))}
      />
    </FullRow>
  );

  if (flat) {
    const [guest] = party.guests;
    return (
      <>
        {editing === "flat" ? (
          <FullRow>
            <RowForm
              {...form}
              guest={fieldsOf(guest)}
              party={partyFieldsOf(party)}
              onSave={(guestFields, partyFields) =>
                props.onSave(withParty(withGuest(body(), guest.id, guestFields), partyFields))
              }
            />
          </FullRow>
        ) : (
          <Row
            indent={1}
            name={<Text size="sm">{guest.name}</Text>}
            details={[contactText(guest), party.address].filter(Boolean).join(" · ")}
            tags={[...new Set([...party.tags, ...guest.tags])]}
            actions={actions(
              "party",
              <>
                {edit("flat")}
                {addGuest}
                {addPlusOne(guest.id)}
                {deleteParty}
              </>,
            )}
          />
        )}
        {newRow}
        {errorRow}
      </>
    );
  }

  const Caret = props.open ? CaretDownIcon : CaretRightIcon;
  return (
    <>
      {editing === "party" ? (
        <FullRow>
          <RowForm
            {...form}
            party={partyFieldsOf(party)}
            onSave={(_, fields) => props.onSave(withParty(body(), fields))}
          />
        </FullRow>
      ) : (
        <Row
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
          tags={party.tags}
          actions={actions(
            "party",
            <>
              {edit("party")}
              {addGuest}
              {deleteParty}
            </>,
          )}
        />
      )}
      {props.open &&
        party.guests.flatMap((guest) => [
          editing === guest.id ? (
            <FullRow key={guest.id}>
              <RowForm
                {...form}
                guest={fieldsOf(guest)}
                onSave={(fields) => props.onSave(withGuest(body(), guest.id, fields))}
              />
            </FullRow>
          ) : (
            <Row
              key={guest.id}
              indent={1}
              name={<Text size="sm">{guest.name}</Text>}
              details={contactText(guest)}
              tags={guest.tags}
              actions={actions(
                guest.id,
                <>
                  {edit(guest.id)}
                  {addPlusOne(guest.id)}
                  {!lastHost && remove(guest.id)}
                </>,
              )}
            />
          ),
          ...guest.plus_ones.map((plusOne) =>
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
                tags={plusOne.tags}
                actions={actions(
                  plusOne.id,
                  <>
                    {edit(plusOne.id)}
                    {remove(plusOne.id)}
                  </>,
                )}
              />
            ),
          ),
        ])}
      {newRow}
      {errorRow}
    </>
  );
}
