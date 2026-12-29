import { Group, Loader, Stack, Text, TextInput, Title } from "@mantine/core";
import { getRouteApi } from "@tanstack/react-router";
import { useState } from "react";
import { errorMessage, useParties } from "../api";
import { AppAlert } from "../components/AppAlert";
import { AddParties } from "../guests/AddParties";
import { countText, searchParties } from "../guests/guestList";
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
  const found = searchParties(parties ?? [], query);

  return (
    <Stack gap="lg" maw={800}>
      <Group justify="space-between" align="baseline">
        <Title order={2}>Guest list</Title>
        {parties && (
          <Text size="sm" c="dimmed">
            {countText(parties)}
          </Text>
        )}
      </Group>
      <AddParties tenantId={tenantId} />
      {isPending && <Loader />}
      {isError && (
        <AppAlert kind="error" title="Could not load the guest list">
          {errorMessage(error)}
        </AppAlert>
      )}
      {parties?.length === 0 && <Text c="dimmed">No guests yet. Add your first party above.</Text>}
      {parties && parties.length > 0 && (
        <>
          <TextInput
            aria-label="Search"
            placeholder="Search"
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
          />
          {found.length === 0 ? (
            <Text c="dimmed">No guest matches your search.</Text>
          ) : (
            <PartyTable tenantId={tenantId} parties={found} />
          )}
        </>
      )}
    </Stack>
  );
}
