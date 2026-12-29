import { Table, Text } from "@mantine/core";
import type { Party } from "../api";

export function PartyTable({ parties }: { tenantId: string; parties: Party[] }) {
  return (
    <Table>
      <Table.Thead>
        <Table.Tr>
          <Table.Th>Party</Table.Th>
          <Table.Th w={80}>Guests</Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {parties.map((party) => (
          <PartyRow key={party.id} party={party} />
        ))}
      </Table.Tbody>
    </Table>
  );
}

function PartyRow({ party }: { party: Party }) {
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
    </Table.Tr>
  );
}
