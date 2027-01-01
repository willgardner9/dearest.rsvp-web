import { Button, Group, Modal, Stack, Textarea, TextInput } from "@mantine/core";
import { useForm } from "@mantine/form";
import { errorMessage, useAddEvent, useSaveEvent, type WeddingEvent } from "../api";
import { AppAlert } from "../components/AppAlert";
import { weddingDateError } from "../weddingDetails";
import {
  eventFormValues,
  NAME_MAX,
  NOTE_MAX,
  PLACE_MAX,
  toEventBody,
  type EventValues,
} from "./eventForm";

type Props = {
  tenantId: string;
  /** `null` for a new event. */
  event: WeddingEvent | null;
  weddingDate: string | null;
  onClose: () => void;
};

export function EventDialog({ tenantId, event, weddingDate, onClose }: Props) {
  const add = useAddEvent(tenantId);
  const save = useSaveEvent(tenantId);
  const saving = add.isPending || save.isPending;
  const error = add.error ?? save.error;
  const form = useForm<EventValues>({
    initialValues: eventFormValues(event, weddingDate),
    validate: {
      name: (name) => (name.trim() === "" ? "Enter a name." : null),
      date: weddingDateError,
    },
  });

  // A failed save keeps the dialog open, with its text.
  const onSubmit = form.onSubmit((values) => {
    const body = toEventBody(values);
    if (event) save.mutate({ eventId: event.id, body }, { onSuccess: onClose });
    else add.mutate(body, { onSuccess: onClose });
  });

  return (
    <Modal opened onClose={onClose} title={event ? "Edit event" : "Add event"}>
      <form onSubmit={onSubmit}>
        <Stack>
          {error && (
            <AppAlert kind="error" title="Could not save the event">
              {errorMessage(error)}
            </AppAlert>
          )}
          <TextInput
            label="Name"
            placeholder="Ceremony"
            required
            maxLength={NAME_MAX}
            data-autofocus
            {...form.getInputProps("name")}
          />
          <Group grow align="flex-start">
            <TextInput
              label="Date"
              type="date"
              min="2000-01-01"
              max="2100-12-31"
              {...form.getInputProps("date")}
            />
            <TextInput label="Start time" type="time" {...form.getInputProps("start_time")} />
          </Group>
          <TextInput label="Place" maxLength={PLACE_MAX} {...form.getInputProps("place")} />
          <Textarea
            label="Note"
            autosize
            minRows={2}
            maxLength={NOTE_MAX}
            {...form.getInputProps("note")}
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
