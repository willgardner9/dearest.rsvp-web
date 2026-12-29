import { Button, Group, Table, Text } from "@mantine/core";
import { useState } from "react";
import { errorMessage, useDeleteParty, type Party } from "../api";
import { EditPartyModal } from "./EditPartyModal";

export function PartyTable({ tenantId, parties }: { tenantId: string; parties: Party[] }) {
  return (
    <Table>
      <Table.Thead>
        <Table.Tr>
          <Table.Th>Party</Table.Th>
          <Table.Th w={80}>Guests</Table.Th>
          <Table.Th />
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {parties.map((party) => (
          <PartyRow key={party.id} tenantId={tenantId} party={party} />
        ))}
      </Table.Tbody>
    </Table>
  );
}

function PartyRow({ tenantId, party }: { tenantId: string; party: Party }) {
  const remove = useDeleteParty(tenantId);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const contacts = party.guests.flatMap(({ email, phone }) =>
    [email, phone].filter((value) => value !== null),
  );
  return (
    <Table.Tr>
      <Table.Td style={{ overflowWrap: "anywhere" }}>
        <Text size="sm">{party.guests.map((guest) => guest.name).join(", ")}</Text>
        {contacts.length > 0 && (
          <Text size="xs" c="dimmed">
            {contacts.join(", ")}
          </Text>
        )}
      </Table.Td>
      <Table.Td>{party.guests.length}</Table.Td>
      <Table.Td>
        <Group gap="xs" justify="flex-end">
          {remove.isError && (
            <Text size="sm" c="red">
              {errorMessage(remove.error)}
            </Text>
          )}
          {confirming ? (
            <>
              <Text size="sm">Delete this party?</Text>
              <Button
                size="xs"
                color="red"
                loading={remove.isPending}
                onClick={() => remove.mutate(party.id)}
              >
                Yes, delete
              </Button>
              <Button size="xs" variant="default" onClick={() => setConfirming(false)}>
                No
              </Button>
            </>
          ) : (
            <>
              <Button size="xs" variant="default" onClick={() => setEditing(true)}>
                Edit
              </Button>
              <Button size="xs" variant="subtle" color="red" onClick={() => setConfirming(true)}>
                Delete
              </Button>
            </>
          )}
        </Group>
        {editing && (
          <EditPartyModal tenantId={tenantId} party={party} onClose={() => setEditing(false)} />
        )}
      </Table.Td>
    </Table.Tr>
  );
}
