import {
  Anchor,
  Box,
  Button,
  Checkbox,
  Chip,
  Group,
  Loader,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import { getRouteApi, Link, useBlocker } from "@tanstack/react-router";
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
import classes from "../events/InviteDrawer.module.css";
import { InviteList } from "../events/InviteList";
import {
  draftInvites,
  editDraft,
  forgetSent,
  inviteErrorText,
  inviteView,
  setInvited,
  type Draft,
} from "../events/invites";
import { tagsOf } from "../guests/guestList";

const route = getRouteApi("/w/$tenantId/events/$eventId");

export function EventInvitesPage() {
  const { tenantId, eventId } = route.useParams();
  const events = useEvents(tenantId);
  const parties = useParties(tenantId);
  const event = events.data?.find(({ id }) => id === eventId);
  const error = events.error ?? parties.error;

  return (
    <Stack flex={1}>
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
  const [draft, setDraft] = useState<Draft>(new Map());
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const { tag, shown, targetIds, scope } = inviteView(parties, selected, query);
  const tags = tagsOf(parties);
  const { invited, change: unsaved } = draftInvites(parties, new Set(event.guest_ids), draft);
  const added = unsaved.add.length;
  const removed = unsaved.remove.length;
  const dirty = added + removed > 0;
  const ticked = targetIds.filter((id) => invited.has(id)).length;
  const allTicked = ticked === targetIds.length;
  const subtitle = [whenText(event.date, event.start_time), event.place]
    .filter(Boolean)
    .join("  ·  ");
  // A close of the drawer or a different page must not lose the ticks without a question.
  const blocker = useBlocker({
    shouldBlockFn: () => dirty,
    enableBeforeUnload: () => dirty,
    withResolver: true,
  });

  const edit = (ticks: InvitesBody) => setDraft((now) => editDraft(now, ticks));

  function save() {
    // A failed save keeps the ticks. The alert in the bar gives the error.
    change.mutate(unsaved, { onSuccess: () => setDraft((now) => forgetSent(now, unsaved)) });
  }

  return (
    <Stack flex={1}>
      {subtitle && (
        <Text size="sm" c="dimmed">
          {subtitle}
        </Text>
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
            onChange={(input) => setQuery(input.currentTarget.value)}
          />
          {tags.length > 0 && (
            <Group gap={6} role="group" aria-label="Filter by tag">
              {tags.map((name) => (
                <Chip
                  key={name}
                  size="xs"
                  checked={tag === name}
                  onChange={(checked) => setSelected(checked ? name : null)}
                >
                  #{name}
                </Chip>
              ))}
            </Group>
          )}
          {shown.length === 0 ? (
            <Text c="dimmed">No guest matches your filter.</Text>
          ) : (
            <>
              <Checkbox
                fw={600}
                pb="sm"
                style={{ borderBottom: "1px solid var(--mantine-color-default-border)" }}
                label={`${scope === "all" ? "All guests" : `All ${scope}`} (${targetIds.length})`}
                checked={allTicked}
                indeterminate={!allTicked && ticked > 0}
                onChange={() => edit(setInvited(targetIds, !allTicked, invited))}
              />
              <InviteList parties={shown} invited={invited} onChange={edit} />
            </>
          )}
          <Box className={classes.bar}>
            <Stack gap="sm">
              {change.isError && (
                <AppAlert kind="error" title="Could not save the invites">
                  {inviteErrorText(change.error)}
                </AppAlert>
              )}
              {blocker.status === "blocked" ? (
                <Group justify="space-between">
                  <Text size="sm">Discard your changes?</Text>
                  <Group gap="xs">
                    <Button variant="default" onClick={blocker.reset}>
                      Keep editing
                    </Button>
                    <Button color="red" onClick={blocker.proceed}>
                      Discard
                    </Button>
                  </Group>
                </Group>
              ) : (
                <Group justify="space-between">
                  <Text size="sm" c="dimmed">
                    {dirty
                      ? [added && `${added} to add`, removed && `${removed} to remove`]
                          .filter(Boolean)
                          .join("  ·  ")
                      : invitedText(event.guest_ids.length)}
                  </Text>
                  <Group gap="xs">
                    <Button
                      variant="default"
                      disabled={!dirty}
                      onClick={() => {
                        setDraft(new Map());
                        change.reset();
                      }}
                    >
                      Cancel
                    </Button>
                    <Button disabled={!dirty} loading={change.isPending} onClick={save}>
                      Save
                    </Button>
                  </Group>
                </Group>
              )}
            </Stack>
          </Box>
        </>
      )}
    </Stack>
  );
}
