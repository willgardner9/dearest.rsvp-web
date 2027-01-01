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
  // A new list has no table, so the part that adds guests is in the middle of the page.
  const empty = parties !== undefined && parties.length === 0;
  // The preview of the new parties shows above the table.
  const [previewSlot, setPreviewSlot] = useState<HTMLDivElement | null>(null);

  function setHidden(value: boolean) {
    setWantHidden(value);
    saveHidden(value);
  }

  return (
    <Stack gap="lg" pt="xl" px="md" w="100%" maw={empty ? 760 : undefined} mx="auto">
      <Group justify="space-between" align="baseline">
        <Title order={2}>Guest list</Title>
        {parties && hasParties && (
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
      <Flex
        direction={empty ? "column" : { base: "column", md: "row" }}
        align="stretch"
        gap={empty ? "sm" : "xl"}
      >
        {/* The part stays in the page when hidden, so the typed text stays. */}
        <Box
          w={empty ? "100%" : { base: "100%", md: 400 }}
          style={{ flex: "none", display: hidden ? "none" : undefined }}
        >
          <AddParties
            tenantId={tenantId}
            previewSlot={hidden ? null : previewSlot}
            onHide={hasParties ? () => setHidden(true) : undefined}
            // The part stays after a save, also if the user hid it for an older list.
            onAdded={() => setHidden(false)}
          />
        </Box>
        <Stack gap="sm" style={{ flex: 1, minWidth: 0 }}>
          <div ref={setPreviewSlot} />
          {hasParties && (
            <>
              {/* The button shares the line of the search, so the table does not move. */}
              <Group gap="sm" wrap="nowrap">
                {hidden && (
                  <Button variant="default" onClick={() => setHidden(false)}>
                    Add guests
                  </Button>
                )}
                <TextInput
                  aria-label="Search"
                  placeholder="Search names or #tags"
                  style={{ flex: 1 }}
                  value={query}
                  onChange={(event) => setQuery(event.currentTarget.value)}
                />
              </Group>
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
