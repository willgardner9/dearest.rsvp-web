import { Box, Button, Flex, Group, Loader, Stack, Text, TextInput, Title } from "@mantine/core";
import { getRouteApi } from "@tanstack/react-router";
import { useState } from "react";
import { errorMessage, useParties } from "../api";
import { AppAlert } from "../components/AppAlert";
import { AddParties } from "../guests/AddParties";
import { readHidden, saveHidden } from "../guests/addPanel";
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
  const [query, setQuery] = useState("");
  const [wantEdit, setEdit] = useState<RowEdit | null>(null);
  const edit = liveEdit(parties ?? [], wantEdit);
  const found = shownParties(parties ?? [], query, edit?.partyId ?? null);
  const [wantHidden, setWantHidden] = useState(readHidden);
  // An empty list always shows the part that adds guests.
  const hasParties = parties !== undefined && parties.length > 0;
  const hidden = wantHidden && hasParties;
  // The preview of the new parties shows above the table.
  const [previewSlot, setPreviewSlot] = useState<HTMLDivElement | null>(null);

  function setHidden(value: boolean) {
    setWantHidden(value);
    saveHidden(value);
  }

  return (
    <Stack gap="lg" pt="xl" px="md">
      <Group justify="space-between" align="baseline">
        <Title order={2}>Guest list</Title>
        {parties && (
          <Text size="sm" c="dimmed">
            {countText(parties)}
          </Text>
        )}
      </Group>
      {isPending && <Loader />}
      {isError && (
        <AppAlert kind="error" title="Could not load the guest list">
          {errorMessage(error)}
        </AppAlert>
      )}
      <Flex direction={{ base: "column", md: "row" }} align="stretch" gap="xl">
        {/* The part stays in the page when hidden, so the typed text stays. */}
        <Box
          w={{ base: "100%", md: 400 }}
          style={{ flex: "none", display: hidden ? "none" : undefined }}
        >
          <Stack gap="xs">
            {hasParties && (
              <Group justify="flex-end">
                <Button size="xs" variant="subtle" onClick={() => setHidden(true)}>
                  Hide
                </Button>
              </Group>
            )}
            <AddParties tenantId={tenantId} previewSlot={hidden ? null : previewSlot} />
          </Stack>
        </Box>
        <Stack gap="sm" style={{ flex: 1, minWidth: 0 }}>
          {hidden && (
            <Group>
              <Button variant="default" onClick={() => setHidden(false)}>
                Add guests
              </Button>
            </Group>
          )}
          <div ref={setPreviewSlot} />
          {hasParties && (
            <>
              <TextInput
                aria-label="Search"
                placeholder="Search names or #tags"
                value={query}
                onChange={(event) => setQuery(event.currentTarget.value)}
              />
              {found.length === 0 ? (
                <Text c="dimmed">No guest matches your search.</Text>
              ) : (
                <PartyTable
                  tenantId={tenantId}
                  parties={found}
                  allTags={tagsOf(parties)}
                  edit={edit}
                  onEdit={setEdit}
                />
              )}
            </>
          )}
        </Stack>
      </Flex>
    </Stack>
  );
}
