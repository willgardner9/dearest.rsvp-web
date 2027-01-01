import { Anchor, Button, Chip, Group, Loader, Stack, Text, TextInput } from "@mantine/core";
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
import { inviteErrorText, inviteView, setInvited } from "../events/invites";
import { tagsOf } from "../guests/guestList";

const route = getRouteApi("/w/$tenantId/events/$eventId");

export function EventInvitesPage() {
  const { tenantId, eventId } = route.useParams();
  const events = useEvents(tenantId);
  const parties = useParties(tenantId);
  const event = events.data?.find(({ id }) => id === eventId);
  const error = events.error ?? parties.error;

  return (
    <Stack>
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
  const [selected, setSelected] = useState<string | null>(null);
  const { tag, shown, targetIds, scope } = inviteView(parties, selected, query);
  const tags = tagsOf(parties);
  const subtitle = [whenText(event.date, event.start_time), event.place]
    .filter(Boolean)
    .join("  ·  ");

  function send(body: InvitesBody) {
    if (body.add.length === 0 && body.remove.length === 0) return;
    setFailure(null);
    change.mutateAsync(body).catch(setFailure);
  }

  const toAdd = setInvited(targetIds, true, invited);
  const toRemove = setInvited(targetIds, false, invited);
  const filter = scope === "all" ? "all" : scope === "shown" ? "all shown" : `all ${scope}`;

  return (
    <Stack>
      {/* The drawer title shows the name of the event. */}
      <Group justify="space-between" align="baseline">
        {subtitle && (
          <Text size="sm" c="dimmed">
            {subtitle}
          </Text>
        )}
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
          <TextInput
            aria-label="Search"
            placeholder="Search names or #tags"
            value={query}
            onChange={(input) => {
              setQuery(input.currentTarget.value);
              // The remove question is about the old filter.
              setRemoving(false);
            }}
          />
          {tags.length > 0 && (
            <Group gap={6} role="group" aria-label="Filter by tag">
              {tags.map((name) => (
                <Chip
                  key={name}
                  size="xs"
                  checked={tag === name}
                  onChange={(checked) => {
                    setSelected(checked ? name : null);
                    setRemoving(false);
                  }}
                >
                  #{name}
                </Chip>
              ))}
            </Group>
          )}
          {/* A second dialog on the drawer goes behind it, and Escape closes the two. */}
          {removing && (
            <Group justify="space-between">
              <Text size="sm">
                Remove {toRemove.remove.length}{" "}
                {toRemove.remove.length === 1 ? "invite" : "invites"} from {event.name}?
              </Text>
              <Group gap="xs">
                <Button variant="default" size="compact-sm" onClick={() => setRemoving(false)}>
                  Cancel
                </Button>
                <Button
                  color="red"
                  size="compact-sm"
                  onClick={() => {
                    send(toRemove);
                    setRemoving(false);
                  }}
                >
                  Remove
                </Button>
              </Group>
            </Group>
          )}
          {shown.length > 0 && (
            <Group justify="flex-end" gap="xs">
              {toRemove.remove.length > 0 && (
                <Button
                  variant="subtle"
                  color="red"
                  size="compact-sm"
                  onClick={() => setRemoving(true)}
                >
                  Remove {filter} ({toRemove.remove.length})
                </Button>
              )}
              {toAdd.add.length > 0 && (
                <Button size="compact-sm" onClick={() => send(toAdd)}>
                  Invite {filter} ({toAdd.add.length})
                </Button>
              )}
            </Group>
          )}
          {shown.length === 0 ? (
            <Text c="dimmed">No guest matches your filter.</Text>
          ) : (
            <InviteList parties={shown} invited={invited} onChange={send} />
          )}
        </>
      )}
    </Stack>
  );
}
