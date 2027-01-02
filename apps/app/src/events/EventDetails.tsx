import {
  Button,
  Group,
  Loader,
  Modal,
  Select,
  Stack,
  Text,
  Textarea,
  TextInput,
} from "@mantine/core";
import { DatePickerInput, TimePicker } from "@mantine/dates";
import { useForm } from "@mantine/form";
import { useContext, useEffect, useRef, useState } from "react";
import {
  errorMessage,
  useAddEvent,
  useDeleteEvent,
  useReplies,
  useSaveEvent,
  type WeddingEvent,
} from "../api";
import { AppAlert } from "../components/AppAlert";
import { weddingDateError } from "../weddingDetails";
import { DrawerEscapeContext } from "./drawerEscape";
import {
  deleteQuestion,
  eventFormValues,
  NAME_MAX,
  NOTE_MAX,
  PLACE_MAX,
  timeError,
  toEventBody,
  type EventValues,
} from "./eventForm";
import { timeZoneOptions } from "./timeZones";
import classes from "./InviteDrawer.module.css";

type Props = {
  tenantId: string;
  /** `null` for a new event. */
  event: WeddingEvent | null;
  weddingDate: string | null;
  /** The time zone of a new event. */
  defaultZone: string;
  /** The ID of a new event, after the save. */
  onCreated: (eventId: string) => void;
  onDeleted: () => void;
};

/** The form of an event, in the event drawer. */
export function EventDetails(props: Props) {
  const { tenantId, event, weddingDate, defaultZone, onCreated, onDeleted } = props;
  const add = useAddEvent(tenantId);
  const save = useSaveEvent(tenantId);
  const saving = add.isPending || save.isPending;
  const error = add.error ?? save.error;
  const form = useForm<EventValues>({
    initialValues: eventFormValues(event, weddingDate, defaultZone),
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
    if (event) {
      save.mutate({ eventId: event.id, body }, { onSuccess: () => form.resetDirty(values) });
    } else {
      add.mutate(body, { onSuccess: (created) => onCreated(created.id) });
    }
  });
  const saved = save.isSuccess && !form.isDirty();

  return (
    <form className={classes.panel} onSubmit={onSubmit}>
      <Stack flex={1}>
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
        <Select
          label="Time zone"
          required
          searchable
          allowDeselect={false}
          data={timeZoneOptions(form.values.time_zone)}
          nothingFoundMessage="No time zone has that name"
          {...form.getInputProps("time_zone")}
        />
        <TextInput label="Place" maxLength={PLACE_MAX} {...form.getInputProps("place")} />
        <Textarea
          label="Note"
          autosize
          minRows={2}
          maxLength={NOTE_MAX}
          {...form.getInputProps("note")}
        />
        <Group className={classes.bar} justify="space-between">
          {event ? (
            <DeleteEvent tenantId={tenantId} event={event} onDeleted={onDeleted} />
          ) : (
            <span />
          )}
          <Group>
            {saved && (
              <Text size="sm" c="dimmed" role="status">
                Saved
              </Text>
            )}
            <Button type="submit" loading={saving}>
              {event ? "Save" : "Create and add guests"}
            </Button>
          </Group>
        </Group>
      </Stack>
    </form>
  );
}

type DeleteProps = { tenantId: string; event: WeddingEvent; onDeleted: () => void };

function DeleteEvent({ tenantId, event, onDeleted }: DeleteProps) {
  const remove = useDeleteEvent(tenantId);
  const [asking, setAsking] = useState(false);
  const lockEscape = useContext(DrawerEscapeContext);
  useEffect(() => {
    if (!asking) return;
    lockEscape(true);
    return () => lockEscape(false);
  }, [asking, lockEscape]);

  // The reload of the list removes this form before the end of the delete. A callback of
  // `mutate` does not run then, so use the promise.
  function confirm() {
    remove
      .mutateAsync(event.id)
      .then(onDeleted)
      // The dialog shows the error.
      .catch(() => {});
  }

  return (
    <>
      <Button variant="subtle" color="red" onClick={() => setAsking(true)}>
        Delete event
      </Button>
      {/* The drawer has a z-index of 200, so the dialog needs a larger one. */}
      <Modal opened={asking} onClose={() => setAsking(false)} title="Delete event" zIndex={300}>
        <Stack>
          {remove.isError && (
            <AppAlert kind="error" title="Could not delete the event">
              {errorMessage(remove.error)}
            </AppAlert>
          )}
          <DeleteQuestion
            tenantId={tenantId}
            event={event}
            deleting={remove.isPending}
            onCancel={() => setAsking(false)}
            onDelete={confirm}
          />
        </Stack>
      </Modal>
    </>
  );
}

type QuestionProps = {
  tenantId: string;
  event: WeddingEvent;
  deleting: boolean;
  onCancel: () => void;
  onDelete: () => void;
};

// The dialog mounts this only while it is open, so the replies load at each open.
function DeleteQuestion({ tenantId, event, deleting, onCancel, onDelete }: QuestionProps) {
  const replies = useReplies(tenantId, event.id);
  // An old count can be wrong, so wait for the load.
  const loading = replies.isFetching;
  // With no replies to count, the question does not name them.
  const count = replies.isError ? 0 : (replies.data?.length ?? 0);

  return (
    <>
      {!loading && replies.isError && (
        <AppAlert kind="error" title="Could not load the replies">
          {errorMessage(replies.error)}
        </AppAlert>
      )}
      {loading ? <Loader /> : <Text>{deleteQuestion(event, count)}</Text>}
      <Group justify="flex-end">
        <Button variant="default" onClick={onCancel}>
          Cancel
        </Button>
        <Button color="red" disabled={loading} loading={deleting} onClick={onDelete}>
          Delete
        </Button>
      </Group>
    </>
  );
}
