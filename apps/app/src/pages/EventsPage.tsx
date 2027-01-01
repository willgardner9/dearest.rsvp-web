import {
  Anchor,
  Button,
  Drawer,
  Group,
  Loader,
  Modal,
  Stack,
  Table,
  Text,
  Title,
} from "@mantine/core";
import { getRouteApi, Link, Outlet, useNavigate, useParams } from "@tanstack/react-router";
import { useState } from "react";
import { errorMessage, useDeleteEvent, useEvents, useTenant, type WeddingEvent } from "../api";
import { AppAlert } from "../components/AppAlert";
import { DrawerEscapeContext } from "../events/drawerEscape";
import drawerClasses from "../events/InviteDrawer.module.css";
import { EventDialog } from "../events/EventDialog";
import { deleteQuestion, invitedText, whenText } from "../events/eventForm";

const route = getRouteApi("/w/$tenantId/events");

export function EventsPage() {
  const { tenantId } = route.useParams();
  // The key closes the dialogs of a different wedding.
  return <EventList key={tenantId} tenantId={tenantId} />;
}

function EventList({ tenantId }: { tenantId: string }) {
  const { data: events, isPending, isError, error } = useEvents(tenantId);
  const tenant = useTenant(tenantId);
  // `"new"` is the dialog for a new event.
  const [editing, setEditing] = useState<WeddingEvent | "new" | null>(null);
  const [removing, setRemoving] = useState<WeddingEvent | null>(null);
  const empty = events?.length === 0;
  // The address has an event ID while the drawer of that event is open.
  const { eventId } = useParams({ strict: false });
  const open = events?.find(({ id }) => id === eventId);
  const navigate = useNavigate();
  const [escapeLocked, setEscapeLocked] = useState(false);

  return (
    <Stack maw={960}>
      <Group justify="space-between">
        <Title order={2}>Events</Title>
        {events && !empty && <Button onClick={() => setEditing("new")}>Add event</Button>}
      </Group>
      {isPending && <Loader />}
      {isError && (
        <AppAlert kind="error" title="Could not load the events">
          {errorMessage(error)}
        </AppAlert>
      )}
      {empty && (
        <Stack align="flex-start" gap="sm">
          <Text c="dimmed">Add your first event</Text>
          <Button onClick={() => setEditing("new")}>Add event</Button>
        </Stack>
      )}
      {events && !empty && (
        <Table.ScrollContainer minWidth={640}>
          <Table verticalSpacing="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Event</Table.Th>
                <Table.Th>When</Table.Th>
                <Table.Th>Place</Table.Th>
                <Table.Th>Guests</Table.Th>
                <Table.Th w={150} />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {events.map((event) => (
                <Table.Tr key={event.id}>
                  <Table.Td>
                    <Anchor
                      size="sm"
                      fw={500}
                      renderRoot={(props) => (
                        <Link
                          {...props}
                          to="/w/$tenantId/events/$eventId"
                          params={{ tenantId, eventId: event.id }}
                        />
                      )}
                    >
                      {event.name}
                    </Anchor>
                    {event.note && (
                      <Text size="xs" c="dimmed" lineClamp={2}>
                        {event.note}
                      </Text>
                    )}
                  </Table.Td>
                  <Table.Td>{whenText(event.date, event.start_time)}</Table.Td>
                  <Table.Td>{event.place}</Table.Td>
                  <Table.Td>{invitedText(event.guest_ids.length)}</Table.Td>
                  <Table.Td>
                    <Group gap={4} justify="flex-end" wrap="nowrap">
                      <Button
                        variant="subtle"
                        color="stone"
                        size="compact-sm"
                        onClick={() => setEditing(event)}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="subtle"
                        color="red"
                        size="compact-sm"
                        onClick={() => setRemoving(event)}
                      >
                        Delete
                      </Button>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
      {editing && (
        <EventDialog
          tenantId={tenantId}
          event={editing === "new" ? null : editing}
          weddingDate={tenant.data?.wedding_date ?? null}
          onClose={() => setEditing(null)}
        />
      )}
      {removing && (
        <DeleteDialog tenantId={tenantId} event={removing} onClose={() => setRemoving(null)} />
      )}
      <Drawer
        opened={eventId !== undefined}
        onClose={() => void navigate({ to: "/w/$tenantId/events", params: { tenantId } })}
        position="right"
        classNames={{ content: drawerClasses.content, body: drawerClasses.body }}
        closeOnEscape={!escapeLocked}
        size="lg"
        closeButtonProps={{ "aria-label": "Close" }}
        title={
          <Text fw={600} size="lg">
            {open?.name ?? "Event"}
          </Text>
        }
      >
        <DrawerEscapeContext value={setEscapeLocked}>
          <Outlet />
        </DrawerEscapeContext>
      </Drawer>
    </Stack>
  );
}

function DeleteDialog({
  tenantId,
  event,
  onClose,
}: {
  tenantId: string;
  event: WeddingEvent;
  onClose: () => void;
}) {
  const remove = useDeleteEvent(tenantId);

  return (
    <Modal opened onClose={onClose} title="Delete event">
      <Stack>
        {remove.isError && (
          <AppAlert kind="error" title="Could not delete the event">
            {errorMessage(remove.error)}
          </AppAlert>
        )}
        <Text>{deleteQuestion(event)}</Text>
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <Button
            color="red"
            loading={remove.isPending}
            onClick={() => remove.mutate(event.id, { onSuccess: onClose })}
          >
            Delete
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
