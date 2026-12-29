import { Button, Group, Modal, Stack, Textarea, TextInput } from "@mantine/core";
import { useRef, useState, type FormEvent } from "react";
import { errorMessage, useSaveParty, type Party } from "../api";
import { AppAlert } from "../components/AppAlert";
import { toBody, toForm, type PartyForm } from "./partyForm";

const MAX_GUESTS = 50;

type Guest = PartyForm["guests"][number];

// The values come from the party one time, when the window opens. A new load of the list
// does not replace the text of the user.
export function EditPartyModal({
  tenantId,
  party,
  onClose,
}: {
  tenantId: string;
  party: Party;
  onClose: () => void;
}) {
  const save = useSaveParty(tenantId);
  const [form, setForm] = useState(() => toForm(party));
  const [addedKey, setAddedKey] = useState<string | null>(null);
  const nextKey = useRef(0);

  function change(key: string, values: Partial<Guest>) {
    setForm((old) => ({
      ...old,
      guests: old.guests.map((guest) => (guest.key === key ? { ...guest, ...values } : guest)),
    }));
  }

  function addGuest() {
    const key = `new-${nextKey.current++}`;
    setAddedKey(key);
    setForm((old) => ({
      ...old,
      guests: [...old.guests, { key, id: null, name: "", email: "", phone: "" }],
    }));
  }

  function removeGuest(key: string) {
    setForm((old) => ({ ...old, guests: old.guests.filter((guest) => guest.key !== key) }));
  }

  // The window stays open during a save. A failed save must not lose the typed text.
  function close() {
    if (!save.isPending) onClose();
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    save.mutate({ partyId: party.id, body: toBody(form) }, { onSuccess: onClose });
  }

  return (
    <Modal opened onClose={close} title="Edit party" size="lg">
      <form onSubmit={onSubmit}>
        <Stack>
          {save.isError && (
            <AppAlert kind="error" title="Could not save the party">
              {errorMessage(save.error)}
            </AppAlert>
          )}
          {form.guests.map((guest) => (
            <Group key={guest.key} align="flex-end" gap="xs">
              <TextInput
                label="Name"
                required
                maxLength={100}
                autoFocus={guest.key === addedKey}
                style={{ flex: "1 1 160px" }}
                value={guest.name}
                onChange={(event) => change(guest.key, { name: event.currentTarget.value })}
              />
              <TextInput
                label="Email"
                type="email"
                maxLength={254}
                style={{ flex: "1 1 160px" }}
                value={guest.email}
                onChange={(event) => change(guest.key, { email: event.currentTarget.value })}
              />
              <TextInput
                label="Phone"
                type="tel"
                maxLength={40}
                style={{ flex: "1 1 120px" }}
                value={guest.phone}
                onChange={(event) => change(guest.key, { phone: event.currentTarget.value })}
              />
              <Button
                variant="subtle"
                color="red"
                disabled={form.guests.length === 1}
                onClick={() => removeGuest(guest.key)}
              >
                Remove
              </Button>
            </Group>
          ))}
          <Group>
            <Button
              variant="default"
              disabled={form.guests.length >= MAX_GUESTS}
              onClick={addGuest}
            >
              Add guest
            </Button>
          </Group>
          <Textarea
            label="Address"
            autosize
            minRows={2}
            maxLength={500}
            value={form.address}
            onChange={(event) => {
              const address = event.currentTarget.value;
              setForm((old) => ({ ...old, address }));
            }}
          />
          <Group justify="flex-end">
            <Button variant="default" disabled={save.isPending} onClick={close}>
              Cancel
            </Button>
            <Button type="submit" loading={save.isPending}>
              Save
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
