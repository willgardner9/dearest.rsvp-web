import { Box, Button, Drawer, Group, Loader, Stack, Text, Title } from "@mantine/core";
import { getRouteApi } from "@tanstack/react-router";
import { useState } from "react";
import { errorMessage, useParties, useSite } from "../api";
import { AppAlert } from "../components/AppAlert";
import { TagSearch } from "../events/TagSearch";
import { AddParties } from "../guests/AddParties";
import { countText, liveEdit, shownParties, tagsOf } from "../guests/guestList";
import type { RowEdit } from "../guests/PartyRows";
import { PartyTable } from "../guests/PartyTable";

const route = getRouteApi("/w/$tenantId/guests");

export function GuestsPage() {
  const { tenantId } = route.useParams();
  // The key gives each wedding its own text in the fields.
  return <GuestList key={tenantId} tenantId={tenantId} />;
}

function GuestList({ tenantId }: { tenantId: string }) {
  const { data: parties, isPending, isError, error } = useParties(tenantId);
  const { data: site } = useSite(tenantId);
  const [query, setQuery] = useState("");
  const [wantEdit, setEdit] = useState<RowEdit | null>(null);
  const [tag, setTag] = useState<string | null>(null);
  const edit = liveEdit(parties ?? [], wantEdit);
  const tags = tagsOf(parties ?? []);
  // A new load of the guest list can remove the selected tag.
  const activeTag = tag !== null && tags.includes(tag) ? tag : null;
  const found = shownParties(parties ?? [], query, edit?.partyId ?? null, activeTag);
  const [adding, setAdding] = useState(false);
  const hasParties = parties !== undefined && parties.length > 0;
  // An empty list has no table, so the part that adds guests is in the page.
  const empty = parties !== undefined && parties.length === 0;

  return (
    <Stack maw={960}>
      <Group justify="space-between">
        <Group align="baseline">
          <Title order={2}>Guest list</Title>
          {parties && hasParties && (
            <Text size="sm" c="dimmed">
              {countText(parties)}
            </Text>
          )}
        </Group>
        {hasParties && <Button onClick={() => setAdding(true)}>Add guests</Button>}
      </Group>
      {isPending && <Loader />}
      {isError && (
        <AppAlert kind="error" title="Could not load the guest list">
          {errorMessage(error)}
        </AppAlert>
      )}
      {empty && (
        <Box maw={720}>
          <AddParties tenantId={tenantId} onAdded={() => setAdding(false)} />
        </Box>
      )}
      {hasParties && (
        <Stack gap="sm">
          <TagSearch query={query} onQuery={setQuery} tag={activeTag} onTag={setTag} tags={tags} />
          {found.length === 0 ? (
            <Text c="dimmed">No guest matches your search.</Text>
          ) : (
            <PartyTable
              tenantId={tenantId}
              parties={found}
              allTags={tags}
              siteSlug={site && site.slug}
              edit={edit}
              onEdit={setEdit}
            />
          )}
        </Stack>
      )}
      {/* The drawer stays in the page when closed, so the typed text stays. */}
      {hasParties && (
        <Drawer
          keepMounted
          opened={adding}
          onClose={() => setAdding(false)}
          position="right"
          size="xl"
          closeButtonProps={{ "aria-label": "Close" }}
          title={
            <Text fw={600} size="lg">
              Add guests
            </Text>
          }
        >
          <AddParties tenantId={tenantId} onAdded={() => setAdding(false)} />
        </Drawer>
      )}
    </Stack>
  );
}
