import { Button, Group, Modal, Stack, Textarea, TextInput } from "@mantine/core";
import { DatePickerInput, TimePicker } from "@mantine/dates";
import { useForm } from "@mantine/form";
import { useRef, useState } from "react";
import { errorMessage, useAddEvent, useSaveEvent, type WeddingEvent } from "../api";
import { AppAlert } from "../components/AppAlert";
import { weddingDateError } from "../weddingDetails";
import {
  eventFormValues,
  NAME_MAX,
  NOTE_MAX,
  PLACE_MAX,
  timeError,
  toEventBody,
  type EventValues,
} from "./eventForm";

type Props = {
  tenantId: string;
  /** `null` for a new event. */
  event: WeddingEvent | null;
  weddingDate: string | null;
  onClose: () => void;
  /** Asks to delete the event. The page shows the question above this dialog. */
  onDelete: (event: WeddingEvent) => void;
  /** True while a different dialog is above this one. Escape must close only that one. */
  covered: boolean;
};

export function EventDialog({ tenantId, event, weddingDate, onClose, onDelete, covered }: Props) {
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

  const hours = useRef<HTMLInputElement>(null);
  const minutes = useRef<HTMLInputElement>(null);
  const [partTime, setPartTime] = useState<string | null>(null);

  // A failed save keeps the dialog open, with its text.
  const onSubmit = form.onSubmit((values) => {
    const error = timeError(hours.current?.value ?? "", minutes.current?.value ?? "");
    setPartTime(error);
    if (error) return;
    const body = toEventBody(values);
    if (event) save.mutate({ eventId: event.id, body }, { onSuccess: onClose });
    else add.mutate(body, { onSuccess: onClose });
  });

  return (
    <Modal
      opened
      onClose={onClose}
      closeOnEscape={!covered}
      title={event ? "Edit event" : "Add event"}
    >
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
            <DatePickerInput
              label="Date"
              placeholder="Pick a date"
              valueFormat="ddd D MMM YYYY"
              minDate="2000-01-01"
              maxDate="2100-12-31"
              defaultDate={form.values.date || weddingDate || undefined}
              clearable
              // The picker uses null for no date. The form uses "".
              value={form.values.date || null}
              onChange={(date) => form.setFieldValue("date", date ?? "")}
              error={form.errors.date}
            />
            <TimePicker
              label="Start time"
              withDropdown
              clearable
              hoursInputLabel="Hours"
              minutesInputLabel="Minutes"
              hoursRef={hours}
              minutesRef={minutes}
              value={form.values.start_time}
              onChange={(time) => {
                setPartTime(null);
                form.setFieldValue("start_time", time);
              }}
              error={partTime}
            />
          </Group>
          <TextInput label="Place" maxLength={PLACE_MAX} {...form.getInputProps("place")} />
          <Textarea
            label="Note"
            autosize
            minRows={2}
            maxLength={NOTE_MAX}
            {...form.getInputProps("note")}
          />
          <Group justify="space-between">
            {event ? (
              <Button variant="subtle" color="red" onClick={() => onDelete(event)}>
                Delete event
              </Button>
            ) : (
              <span />
            )}
            <Group>
              <Button variant="default" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" loading={saving}>
                Save
              </Button>
            </Group>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
