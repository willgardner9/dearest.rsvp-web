import {
  Anchor,
  Button,
  Drawer,
  Group,
  Loader,
  Stack,
  Table,
  Tabs,
  Text,
  Title,
} from "@mantine/core";
import { getRouteApi, Link, Outlet, useNavigate, useParams } from "@tanstack/react-router";
import { useState } from "react";
import { errorMessage, useEvents, useTenant } from "../api";
import { AppAlert } from "../components/AppAlert";
import { DrawerEscapeContext } from "../events/drawerEscape";
import drawerClasses from "../events/InviteDrawer.module.css";
import { EventDetails } from "../events/EventDetails";
import { invitedText, whenText } from "../events/eventForm";
import { QuestionsTab } from "../events/QuestionsTab";
import { RepliesTab } from "../events/RepliesTab";
import { defaultTimeZone } from "../events/timeZones";

const route = getRouteApi("/w/$tenantId/events");

export function EventsPage() {
  const { tenantId } = route.useParams();
  // The key closes the form of a new event for a different wedding.
  return <EventList key={tenantId} tenantId={tenantId} />;
}

function EventList({ tenantId }: { tenantId: string }) {
  const { data: events, isPending, isError, error } = useEvents(tenantId);
  const tenant = useTenant(tenantId);
  const [adding, setAdding] = useState(false);
  const empty = events?.length === 0;
  // The address has an event ID while the drawer of that event is open.
  const { eventId } = useParams({ strict: false });
  const open = events?.find(({ id }) => id === eventId);
  const subtitle = open && [whenText(open.date, open.start_time), open.place].filter(Boolean);
  const navigate = useNavigate();
  const [escapeLocked, setEscapeLocked] = useState(false);
  // A new event has no address. Its ID arrives with the first save.
  const isNew = adding && eventId === undefined;
  const weddingDate = tenant.data?.wedding_date ?? null;
  const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const defaultZone = defaultTimeZone(events ?? [], browserZone);

  function close() {
    setAdding(false);
    void navigate({ to: "/w/$tenantId/events", params: { tenantId } });
  }

  function show(id: string) {
    return navigate({ to: "/w/$tenantId/events/$eventId", params: { tenantId, eventId: id } });
  }

  // The drawer stays open, and shows the guests of the new event.
  function showCreated(id: string) {
    void show(id).then(() => setAdding(false));
  }

  return (
    <Stack maw={960}>
      <Group justify="space-between">
        <Title order={2}>Events</Title>
        {events && !empty && <Button onClick={() => setAdding(true)}>Add event</Button>}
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
          <Button onClick={() => setAdding(true)}>Add event</Button>
        </Stack>
      )}
      {events && !empty && (
        <Table.ScrollContainer minWidth={640}>
          <Table verticalSpacing="sm" highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Event</Table.Th>
                <Table.Th>When</Table.Th>
                <Table.Th>Place</Table.Th>
                <Table.Th>Guests</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {events.map((event) => (
                // The link in the row is for the keyboard and for a new browser tab.
                <Table.Tr
                  key={event.id}
                  style={{ cursor: "pointer" }}
                  onClick={(click) => {
                    if (!(click.target as Element).closest("a")) void show(event.id);
                  }}
                >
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
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
      <Drawer
        opened={adding || eventId !== undefined}
        onClose={close}
        position="right"
        classNames={{
          content: drawerClasses.content,
          header: drawerClasses.header,
          body: drawerClasses.body,
        }}
        closeOnEscape={!escapeLocked}
        size="lg"
        closeButtonProps={{ "aria-label": "Close" }}
        title={
          <>
            <Text fw={600} size="lg" lh={1.3}>
              {isNew ? "New event" : (open?.name ?? "Event")}
            </Text>
            {!isNew && subtitle && subtitle.length > 0 && (
              <Text size="sm" c="dimmed" lh={1.3} lineClamp={1}>
                {subtitle.join("  ·  ")}
              </Text>
            )}
          </>
        }
      >
        <DrawerEscapeContext value={setEscapeLocked}>
          {isNew ? (
            <EventDetails
              tenantId={tenantId}
              event={null}
              weddingDate={weddingDate}
              defaultZone={defaultZone}
              onCreated={showCreated}
              onDeleted={close}
            />
          ) : (
            // The key shows the guests first for each event.
            <Tabs key={eventId} defaultValue="guests" className={drawerClasses.tabs}>
              <Tabs.List mb="md" className={drawerClasses.tabList}>
                <Tabs.Tab value="details">Details</Tabs.Tab>
                <Tabs.Tab value="guests">Guests</Tabs.Tab>
                <Tabs.Tab value="questions">Questions</Tabs.Tab>
                <Tabs.Tab value="replies">Replies</Tabs.Tab>
              </Tabs.List>
              <Tabs.Panel value="guests" className={drawerClasses.panel}>
                <Outlet />
              </Tabs.Panel>
              {/* The panel stays mounted, so it keeps the text that is not saved. */}
              <Tabs.Panel value="questions" className={drawerClasses.panel}>
                {open && <QuestionsTab key={open.id} tenantId={tenantId} event={open} />}
              </Tabs.Panel>
              {/* A hidden panel stops its queries. They load again when the tab opens. */}
              <Tabs.Panel value="replies" className={drawerClasses.panel}>
                {open && <RepliesTab tenantId={tenantId} event={open} />}
              </Tabs.Panel>
              <Tabs.Panel value="details" className={drawerClasses.panel}>
                {open && (
                  <EventDetails
                    key={open.id}
                    tenantId={tenantId}
                    event={open}
                    weddingDate={weddingDate}
                    defaultZone={defaultZone}
                    onCreated={showCreated}
                    onDeleted={close}
                  />
                )}
              </Tabs.Panel>
            </Tabs>
          )}
        </DrawerEscapeContext>
      </Drawer>
    </Stack>
  );
}
