import { Loader, Stack, Table, Text } from "@mantine/core";
import { errorMessage, useParties, useReplies, type WeddingEvent } from "../api";
import { AppAlert } from "../components/AppAlert";
import { replyRows, replySummary } from "./replies";

const answerText = (attending: boolean | null) => {
  if (attending === null) return "No reply";
  return attending ? "Coming" : "Not coming";
};

type Props = { tenantId: string; event: WeddingEvent };

/** The replies of an event, in the event drawer. */
export function RepliesTab({ tenantId, event }: Props) {
  const replies = useReplies(tenantId, event.id);
  // A guest can give the name of a plus one with the reply.
  const parties = useParties(tenantId, { fresh: true });
  const error = replies.error ?? parties.error;
  const rows = replies.data && parties.data && replyRows(parties.data, event, replies.data);

  return (
    <Stack>
      {(replies.isPending || parties.isPending) && <Loader />}
      {error && (
        <AppAlert kind="error" title="Could not load the replies">
          {errorMessage(error)}
        </AppAlert>
      )}
      {rows?.length === 0 && <Text c="dimmed">Nobody is invited yet.</Text>}
      {rows && rows.length > 0 && (
        <>
          <Text size="sm" c="dimmed">
            {replySummary(rows)}
          </Text>
          <Table verticalSpacing="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Name</Table.Th>
                <Table.Th>Reply</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rows.map((row) => (
                <Table.Tr key={row.guestId}>
                  <Table.Td>
                    <Text size="sm">{row.name}</Text>
                    {row.detail && (
                      <Text size="xs" c="dimmed">
                        {row.detail}
                      </Text>
                    )}
                  </Table.Td>
                  <Table.Td>{answerText(row.attending)}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </>
      )}
    </Stack>
  );
}
