import { Loader, Stack, Table, Text } from "@mantine/core";
import {
  errorMessage,
  useEvents,
  useParties,
  useReplies,
  type EventQuestion,
  type WeddingEvent,
} from "../api";
import { AppAlert } from "../components/AppAlert";
import { choiceTotals, invitedReplies, replyRows, replySummary, type ReplyRow } from "./replies";
import classes from "./RepliesTab.module.css";

const answerText = (attending: boolean | null) => {
  if (attending === null) return "No reply";
  return attending ? "Coming" : "Not coming";
};

// The widths of the columns of the table with questions, in pixels.
const NAME_WIDTH = 140;
const REPLY_WIDTH = 110;
const ANSWER_WIDTH = 200;

function ReplyTable({ questions, rows }: { questions: EventQuestion[]; rows: ReplyRow[] }) {
  const asks = questions.length > 0;
  const table = (
    <Table
      verticalSpacing="sm"
      layout={asks ? "fixed" : undefined}
      className={asks ? classes.answers : undefined}
    >
      <Table.Thead>
        <Table.Tr>
          <Table.Th scope="col" w={asks ? NAME_WIDTH : undefined}>
            Name
          </Table.Th>
          <Table.Th scope="col" w={asks ? REPLY_WIDTH : undefined}>
            Reply
          </Table.Th>
          {questions.map((question) => (
            <Table.Th scope="col" key={question.id}>
              {question.label}
            </Table.Th>
          ))}
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {rows.map((row) => (
          <Table.Tr key={row.guestId}>
            <Table.Th scope="row" fw={400}>
              <Text size="sm">{row.name}</Text>
              {row.detail && (
                <Text size="xs" c="dimmed">
                  {row.detail}
                </Text>
              )}
            </Table.Th>
            <Table.Td>{answerText(row.attending)}</Table.Td>
            {questions.map((question, index) => (
              <Table.Td key={question.id}>{row.answers[index]}</Table.Td>
            ))}
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
  if (!asks) return table;
  return (
    <Table.ScrollContainer
      minWidth={NAME_WIDTH + REPLY_WIDTH + questions.length * ANSWER_WIDTH}
      // A person who uses the keyboard must be able to scroll to all answers.
      scrollAreaProps={{
        classNames: { viewport: classes.viewport },
        viewportProps: { tabIndex: 0, role: "region", "aria-label": "Replies table" },
      }}
    >
      {table}
    </Table.ScrollContainer>
  );
}

type Props = { tenantId: string; event: WeddingEvent };

/** The replies of an event, in the event drawer. */
export function RepliesTab({ tenantId, event }: Props) {
  // A different member can change the questions. `event` comes from the same list, so it is
  // the new event after this load.
  const events = useEvents(tenantId, { fresh: true });
  // `isPending` is `false` while the old list from the cache loads again.
  const loadingEvents = events.fetchStatus !== "idle";
  const replies = useReplies(tenantId, event.id);
  // A guest can give the name of a plus one with the reply.
  const parties = useParties(tenantId, { fresh: true });
  const error = events.error ?? replies.error ?? parties.error;
  // The answers do not agree with old questions, so the tab does not show them.
  const current = !loadingEvents && !events.isError;
  const rows =
    current && replies.data && parties.data
      ? replyRows(parties.data, event, replies.data)
      : undefined;

  return (
    <Stack>
      {(loadingEvents || replies.isPending || parties.isPending) && <Loader />}
      {error && (
        <AppAlert kind="error" title="Could not load the replies">
          {errorMessage(error)}
        </AppAlert>
      )}
      {rows?.length === 0 && <Text c="dimmed">Nobody is invited yet.</Text>}
      {replies.data && rows && rows.length > 0 && (
        <>
          <Text size="sm" c="dimmed">
            {replySummary(rows)}
          </Text>
          {choiceTotals(event.questions, invitedReplies(rows, replies.data)).map((total, index) => (
            // Two questions can have the same text.
            <div key={index} className={classes.total}>
              <Text size="sm" fw={500}>
                {total.label}
              </Text>
              <Text size="sm" c="dimmed">
                {total.text}
              </Text>
            </div>
          ))}
          <ReplyTable questions={event.questions} rows={rows} />
        </>
      )}
    </Stack>
  );
}
