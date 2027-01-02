import { Badge, Group, Table, TagsInput, Textarea, TextInput } from "@mantine/core";
import { CheckIcon, XIcon } from "@phosphor-icons/react";
import { useId, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  Cell,
  IconAction,
  ONE_LINE_TAGS,
  ROW_HEIGHT,
  useTagPill,
  type Level,
  type TreeLine,
} from "./cells";
import { escapeCancels } from "./escape";
import { cleanTags, type GuestFields, type PartyFields, type RowValues } from "./partyForm";

const MAX_TAGS = 10;

export const NO_GUEST: GuestFields = { name: "", email: "", phone: "", tags: [] };

// The fields get their values one time, when the row goes into edit. A new load of the
// list does not replace the text of the user.
type Props = {
  /** No `guest` makes this the row of the party. */
  guest?: GuestFields;
  /** With a `guest`, this adds the party fields of a flat row. */
  party?: PartyFields;
  /** A plus one can have no name. */
  nameRequired?: boolean;
  plusOne?: boolean;
  indent: Level;
  lines?: TreeLine[];
  allTags: string[];
  saving: boolean;
  /** `shown` has the values that the form got when it opened. */
  onSave: (guest: GuestFields, party: PartyFields, shown: RowValues) => void;
  onCancel: () => void;
};

/** A row in edit. Each field is in the column of its value. */
export function EditRow(props: Props) {
  const { saving, nameRequired = true } = props;
  // The fields are in different cells, so each one names the form.
  const form = useId();
  const tagPill = useTagPill();
  const [shown] = useState<RowValues>(() => ({
    guest: props.guest ?? NO_GUEST,
    party: props.party,
  }));
  const [guest, setGuest] = useState(props.guest ?? NO_GUEST);
  const [party, setParty] = useState(props.party ?? { name: "", tags: [], address: "" });
  const change = (values: Partial<GuestFields>) => setGuest((old) => ({ ...old, ...values }));
  const changeParty = (values: Partial<PartyFields>) => setParty((old) => ({ ...old, ...values }));

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!saving) props.onSave(guest, party, shown);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTableRowElement>) {
    if (escapeCancels(event)) {
      if (!saving) props.onCancel();
      return;
    }
    // `Enter` in a tags field with no text saves. With text it adds a tag.
    const target = event.target as HTMLElement;
    if (event.key !== "Enter" || event.defaultPrevented || event.nativeEvent.isComposing) return;
    if (target.getAttribute("aria-label") !== "Tags") return;
    event.preventDefault();
    (document.getElementById(form) as HTMLFormElement | null)?.requestSubmit();
  }

  const field = { form, size: "xs", style: { flex: 1, minWidth: 0 } } as const;

  const name = props.guest ? (
    <TextInput
      {...field}
      aria-label="Name"
      placeholder={nameRequired ? "Name" : "TBC"}
      required={nameRequired}
      maxLength={100}
      autoFocus
      value={guest.name}
      onChange={(event) => change({ name: event.currentTarget.value })}
    />
  ) : (
    <TextInput
      {...field}
      aria-label="Party name"
      placeholder="Party name"
      maxLength={100}
      autoFocus
      value={party.name}
      onChange={(event) => changeParty({ name: event.currentTarget.value })}
    />
  );

  // A `Textarea` of one line keeps the line ends of an old address.
  const address = (
    <Textarea
      {...field}
      aria-label="Address"
      placeholder="Address"
      rows={1}
      maxLength={500}
      value={party.address}
      onChange={(event) => changeParty({ address: event.currentTarget.value })}
    />
  );

  // The row of the party changes the party tags. A different row changes the guest tags.
  const tags = props.guest ? guest.tags : party.tags;

  return (
    <Table.Tr h={ROW_HEIGHT} onKeyDown={onKeyDown}>
      <Cell indent={props.indent} lines={props.lines}>
        <Group gap={6} wrap="nowrap">
          {props.plusOne && (
            <Badge size="sm" variant="outline" color="orange" style={{ flex: "none" }}>
              +1
            </Badge>
          )}
          {name}
        </Group>
      </Cell>
      <Cell>
        <Group gap={4} wrap="nowrap">
          {props.guest && (
            <>
              <TextInput
                {...field}
                aria-label="Email"
                placeholder="Email"
                type="email"
                maxLength={254}
                value={guest.email}
                onChange={(event) => change({ email: event.currentTarget.value })}
              />
              <TextInput
                {...field}
                aria-label="Phone"
                placeholder="Phone"
                type="tel"
                maxLength={40}
                value={guest.phone}
                onChange={(event) => change({ phone: event.currentTarget.value })}
              />
            </>
          )}
          {props.party && address}
          {props.party && props.guest && (
            <TextInput
              {...field}
              aria-label="Party name"
              placeholder="Party name"
              maxLength={100}
              value={party.name}
              onChange={(event) => changeParty({ name: event.currentTarget.value })}
            />
          )}
        </Group>
      </Cell>
      <Cell>
        <TagsInput
          size="xs"
          aria-label="Tags"
          placeholder={tags.length === 0 ? "Tags" : undefined}
          data={props.allTags}
          maxTags={MAX_TAGS}
          splitChars={[",", " "]}
          styles={ONE_LINE_TAGS}
          renderPill={tagPill}
          value={tags}
          onChange={(next) => {
            const clean = cleanTags(next);
            if (props.guest) change({ tags: clean });
            else changeParty({ tags: clean });
          }}
        />
      </Cell>
      <Cell>
        <form id={form} onSubmit={onSubmit}>
          <Group gap={2} justify="flex-end" wrap="nowrap">
            <IconAction label="Save" submit loading={saving}>
              <CheckIcon />
            </IconAction>
            <IconAction label="Cancel" color="gray" disabled={saving} onClick={props.onCancel}>
              <XIcon />
            </IconAction>
          </Group>
        </form>
      </Cell>
    </Table.Tr>
  );
}
