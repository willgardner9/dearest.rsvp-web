import { Button, Group, Stack, TagsInput, Textarea, TextInput } from "@mantine/core";
import { useState, type FormEvent, type KeyboardEvent } from "react";
import { errorMessage } from "../api";
import { AppAlert } from "../components/AppAlert";
import { cleanTags, type GuestFields, type PartyFields } from "./partyForm";

const MAX_TAGS = 10;

export const NO_GUEST: GuestFields = { name: "", email: "", phone: "", tags: [] };

// The fields get their values one time, when the row goes into edit. A new load of the
// list does not replace the text of the user.
type Props = {
  /** No `guest` gives no guest fields, and no `party` gives no party fields. */
  guest?: GuestFields;
  party?: PartyFields;
  /** A plus one can have no name. */
  nameRequired?: boolean;
  allTags: string[];
  saving: boolean;
  error: unknown;
  onSave: (guest: GuestFields, party: PartyFields) => void;
  onCancel: () => void;
};

function Tags(props: {
  label: string;
  value: string[];
  allTags: string[];
  onChange: (tags: string[]) => void;
}) {
  return (
    <TagsInput
      label={props.label}
      data={props.allTags}
      maxTags={MAX_TAGS}
      splitChars={[",", " "]}
      style={{ flex: "1 1 160px" }}
      value={props.value}
      onChange={(tags) => props.onChange(cleanTags(tags))}
    />
  );
}

export function RowForm(props: Props) {
  const { allTags, saving, nameRequired = true } = props;
  const [guest, setGuest] = useState(props.guest ?? NO_GUEST);
  const [party, setParty] = useState(props.party ?? { name: "", tags: [], address: "" });
  const change = (values: Partial<GuestFields>) => setGuest((old) => ({ ...old, ...values }));
  const changeParty = (values: Partial<PartyFields>) => setParty((old) => ({ ...old, ...values }));

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!saving) props.onSave(guest, party);
  }

  // A field with an open list uses Escape first, and stops the default action.
  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape" && !event.defaultPrevented && !saving) props.onCancel();
  }

  return (
    <form onSubmit={onSubmit} onKeyDown={onKeyDown}>
      <Stack gap="xs">
        {props.error != null && (
          <AppAlert kind="error" title="Could not save the party">
            {errorMessage(props.error)}
          </AppAlert>
        )}
        {props.guest && (
          <Group align="flex-end" gap="xs">
            <TextInput
              label="Name"
              placeholder={nameRequired ? undefined : "TBC"}
              required={nameRequired}
              maxLength={100}
              autoFocus
              style={{ flex: "1 1 160px" }}
              value={guest.name}
              onChange={(event) => change({ name: event.currentTarget.value })}
            />
            <TextInput
              label="Email"
              type="email"
              maxLength={254}
              style={{ flex: "1 1 160px" }}
              value={guest.email}
              onChange={(event) => change({ email: event.currentTarget.value })}
            />
            <TextInput
              label="Phone"
              type="tel"
              maxLength={40}
              style={{ flex: "1 1 120px" }}
              value={guest.phone}
              onChange={(event) => change({ phone: event.currentTarget.value })}
            />
            <Tags
              label="Tags"
              value={guest.tags}
              allTags={allTags}
              onChange={(tags) => change({ tags })}
            />
          </Group>
        )}
        {props.party && (
          <Group align="flex-start" gap="xs">
            <TextInput
              label="Party name"
              maxLength={100}
              autoFocus={!props.guest}
              style={{ flex: "1 1 160px" }}
              value={party.name}
              onChange={(event) => changeParty({ name: event.currentTarget.value })}
            />
            <Tags
              label="Party tags"
              value={party.tags}
              allTags={allTags}
              onChange={(tags) => changeParty({ tags })}
            />
            <Textarea
              label="Address"
              autosize
              minRows={1}
              maxLength={500}
              style={{ flex: "2 1 220px" }}
              value={party.address}
              onChange={(event) => changeParty({ address: event.currentTarget.value })}
            />
          </Group>
        )}
        <Group justify="flex-end" gap="xs">
          <Button size="xs" variant="default" disabled={saving} onClick={props.onCancel}>
            Cancel
          </Button>
          <Button size="xs" type="submit" loading={saving}>
            Save
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
