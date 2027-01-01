import {
  Anchor,
  Button,
  Group,
  Loader,
  Menu,
  Modal,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { getRouteApi, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  errorMessage,
  useChangeInvites,
  useEvents,
  useParties,
  type InvitesBody,
  type Party,
  type WeddingEvent,
} from "../api";
import { AppAlert } from "../components/AppAlert";
import { invitedText, whenText } from "../events/eventForm";
import { InviteList } from "../events/InviteList";
import { inviteErrorText, peopleIds, setInvited, tagIds } from "../events/invites";
import { searchParties, tagsOf } from "../guests/guestList";

const route = getRouteApi("/w/$tenantId/events/$eventId");

export function EventInvitesPage() {
  const { tenantId, eventId } = route.useParams();
  const events = useEvents(tenantId);
  const parties = useParties(tenantId);
  const event = events.data?.find(({ id }) => id === eventId);
  const error = events.error ?? parties.error;

  return (
    <Stack maw={720}>
      <Anchor
        size="sm"
        renderRoot={(props) => <Link {...props} to="/w/$tenantId/events" params={{ tenantId }} />}
      >
        ‹ Events
      </Anchor>
      {(events.isPending || parties.isPending) && <Loader />}
      {error && (
        <AppAlert kind="error" title="Could not load the invites">
          {errorMessage(error)}
        </AppAlert>
      )}
      {events.data && !event && <Text>This event does not exist.</Text>}
      {/* The key gives each event its own search and error. */}
      {event && parties.data && (
        <Invites key={event.id} tenantId={tenantId} event={event} parties={parties.data} />
      )}
    </Stack>
  );
}

type InvitesProps = { tenantId: string; event: WeddingEvent; parties: Party[] };

function Invites({ tenantId, event, parties }: InvitesProps) {
  const change = useChangeInvites(tenantId, event.id);
  // A later click must not hide the error of an earlier save.
  const [failure, setFailure] = useState<unknown>(null);
  const [query, setQuery] = useState("");
  const [removing, setRemoving] = useState(false);
  const invited = new Set(event.guest_ids);
  const searching = query.trim() !== "";
  const shown = searchParties(parties, query);
  const shownIds = shown.flatMap(peopleIds);
  const tags = tagsOf(parties);
  const subtitle = [whenText(event.date, event.start_time), event.place]
    .filter(Boolean)
    .join("  ·  ");

  function send(body: InvitesBody) {
    if (body.add.length === 0 && body.remove.length === 0) return;
    setFailure(null);
    change.mutateAsync(body).catch(setFailure);
  }

  const toRemove = setInvited(shownIds, false, invited);

  return (
    <Stack>
      <Group justify="space-between" align="baseline">
        <div>
          <Title order={2}>{event.name}</Title>
          {subtitle && (
            <Text size="sm" c="dimmed">
              {subtitle}
            </Text>
          )}
        </div>
        <Text size="sm" c="dimmed">
          {invitedText(event.guest_ids.length)}
        </Text>
      </Group>
      {failure !== null && (
        <AppAlert kind="error" title="Could not save the invites">
          {inviteErrorText(failure)}
        </AppAlert>
      )}
      {parties.length === 0 ? (
        <Text>
          Add guests to your{" "}
          <Anchor
            renderRoot={(props) => (
              <Link {...props} to="/w/$tenantId/guests" params={{ tenantId }} />
            )}
          >
            guest list
          </Anchor>{" "}
          first.
        </Text>
      ) : (
        <>
          <Group gap="sm">
            <TextInput
              aria-label="Search"
              placeholder="Search names or #tags"
              style={{ flex: 1, minWidth: 200 }}
              value={query}
              onChange={(input) => setQuery(input.currentTarget.value)}
            />
            <Menu position="bottom-end">
              <Menu.Target>
                <Button variant="default" disabled={tags.length === 0}>
                  Invite by tag
                </Button>
              </Menu.Target>
              <Menu.Dropdown mah={300} style={{ overflowY: "auto" }}>
                {tags.map((tag) => (
                  <Menu.Item
                    key={tag}
                    onClick={() => send(setInvited(tagIds(parties, tag), true, invited))}
                  >
                    #{tag}
                  </Menu.Item>
                ))}
              </Menu.Dropdown>
            </Menu>
            <Button
              variant="default"
              disabled={shownIds.every((id) => invited.has(id))}
              onClick={() => send(setInvited(shownIds, true, invited))}
            >
              {searching ? "Invite shown" : "Invite all"}
            </Button>
            <Button
              variant="default"
              disabled={toRemove.remove.length === 0}
              onClick={() => setRemoving(true)}
            >
              {searching ? "Remove shown" : "Remove all"}
            </Button>
          </Group>
          {shown.length === 0 ? (
            <Text c="dimmed">No guest matches your search.</Text>
          ) : (
            <InviteList parties={shown} invited={invited} onChange={send} />
          )}
        </>
      )}
      <Modal opened={removing} onClose={() => setRemoving(false)} title="Remove invites">
        <Stack>
          <Text>
            Remove {toRemove.remove.length} {toRemove.remove.length === 1 ? "invite" : "invites"}{" "}
            from {event.name}?
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setRemoving(false)}>
              Cancel
            </Button>
            <Button
              color="red"
              onClick={() => {
                send(toRemove);
                setRemoving(false);
              }}
            >
              Remove
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}
