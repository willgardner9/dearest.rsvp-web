import {
  Anchor,
  Box,
  Button,
  Checkbox,
  Chip,
  Group,
  Loader,
  Modal,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import { getRouteApi, Link } from "@tanstack/react-router";
import { useContext, useEffect, useState } from "react";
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
import { DrawerEscapeContext } from "../events/drawerEscape";
import { whenText } from "../events/eventForm";
import classes from "../events/InviteDrawer.module.css";
import { InviteList } from "../events/InviteList";
import {
  filterRows,
  inviteErrorText,
  personClick,
  personRows,
  setInvited,
  type PersonRow,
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

type List = "invited" | "others";

function Invites({ tenantId, event, parties }: InvitesProps) {
  const change = useChangeInvites(tenantId, event.id);
  const invited = new Set(event.guest_ids);
  // The first list is the one with something to do.
  const [list, setList] = useState<List>(() => (event.guest_ids.length ? "invited" : "others"));
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState<string | null>(null);
  // A later click must not hide the error of an earlier save.
  const [failure, setFailure] = useState<unknown>(null);
  const [removing, setRemoving] = useState(false);
  const lockEscape = useContext(DrawerEscapeContext);
  useEffect(() => {
    lockEscape(removing);
    return () => lockEscape(false);
  }, [removing, lockEscape]);

  const rows = personRows(parties);
  const inList = rows.filter((row) => invited.has(row.id) === (list === "invited"));
  const invitedCount = rows.filter((row) => invited.has(row.id)).length;
  const tags = tagsOf(parties);
  // A new load of the guest list can remove the selected tag.
  const activeTag = tag !== null && tags.includes(tag) ? tag : null;
  const shown = filterRows(inList, parties, activeTag, query);
  const shownIds = shown.map((row) => row.id);
  // A tick stays when the filter hides its row, so the button counts the full list.
  const selected = inList.map((row) => row.id).filter((id) => picked.has(id));
  const hidden = selected.filter((id) => !shownIds.includes(id)).length;
  const ticked = shownIds.filter((id) => picked.has(id)).length;
  const allTicked = shownIds.length > 0 && ticked === shownIds.length;
  const subtitle = [whenText(event.date, event.start_time), event.place]
    .filter(Boolean)
    .join("  ·  ");

  function pick({ add, remove }: InvitesBody) {
    setPicked((now) => {
      const next = new Set(now);
      for (const id of add) next.add(id);
      for (const id of remove) next.delete(id);
      return next;
    });
  }

  // A tick on a host ticks its plus ones also.
  const toggle = (row: PersonRow) => pick(personClick(row.party, row.id, picked));

  function send() {
    const body = list === "invited" ? { add: [], remove: selected } : { add: selected, remove: [] };
    setFailure(null);
    // A failed save keeps the ticks, so a second click tries again.
    change
      .mutateAsync(body)
      .then(() => pick({ add: [], remove: selected }))
      .catch(setFailure);
  }

  if (parties.length === 0) {
    return (
      <Text>
        Add guests to your{" "}
        <Anchor
          renderRoot={(props) => <Link {...props} to="/w/$tenantId/guests" params={{ tenantId }} />}
        >
          guest list
        </Anchor>{" "}
        first.
      </Text>
    );
  }

  const count = selected.length > 0 ? `${selected.length} ` : "";
  const nobody = list === "invited" ? "Nobody is invited yet." : "Everyone is invited.";

  return (
    <Stack flex={1}>
      {subtitle && (
        <Text size="sm" c="dimmed">
          {subtitle}
        </Text>
      )}
      <SegmentedControl
        fullWidth
        value={list}
        onChange={(value) => {
          setList(value as List);
          setPicked(new Set());
          setFailure(null);
        }}
        data={[
          { value: "invited", label: `Invited (${invitedCount})` },
          { value: "others", label: `Not invited (${rows.length - invitedCount})` },
        ]}
      />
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
              checked={activeTag === name}
              onChange={(checked) => setTag(checked ? name : null)}
            >
              #{name}
            </Chip>
          ))}
        </Group>
      )}
      {shown.length === 0 ? (
        <Text c="dimmed">{inList.length === 0 ? nobody : "No guest matches your filter."}</Text>
      ) : (
        <Box>
          <Checkbox
            fw={600}
            className={classes.row}
            label={`Select all (${shown.length})`}
            checked={allTicked}
            indeterminate={!allTicked && ticked > 0}
            onChange={() => pick(setInvited(shownIds, !allTicked, picked))}
          />
          <InviteList rows={shown} selected={picked} onToggle={toggle} />
        </Box>
      )}
      <Box className={classes.bar}>
        <Stack gap="sm">
          {failure !== null && (
            <AppAlert kind="error" title="Could not save the invites">
              {inviteErrorText(failure)}
            </AppAlert>
          )}
          <Group justify="space-between">
            <Text size="sm" c="dimmed">
              {hidden > 0 && `${hidden} selected not shown`}
            </Text>
            <Button
              color={list === "invited" ? "red" : undefined}
              disabled={selected.length === 0}
              onClick={() => (list === "invited" ? setRemoving(true) : send())}
            >
              {list === "invited"
                ? `Remove ${count}from ${event.name}`
                : `Invite ${count}to ${event.name}`}
            </Button>
          </Group>
        </Stack>
      </Box>
      {/* The drawer has a z-index of 200, so the dialog needs a larger one. */}
      <Modal
        opened={removing}
        onClose={() => setRemoving(false)}
        title="Remove invites"
        zIndex={300}
      >
        <Stack>
          <Text>
            Remove {selected.length} {selected.length === 1 ? "invite" : "invites"} from{" "}
            {event.name}?
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setRemoving(false)}>
              Cancel
            </Button>
            <Button
              color="red"
              onClick={() => {
                send();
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
