import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import {
  createEvent,
  deleteEvent,
  listEvents,
  listReplies,
  saveEventQuestions,
  updateEvent,
  updateEventInvites,
  type EventBody,
  type InvitesBody,
  type QuestionsBody,
  type WeddingEvent,
} from "./generated";
import { partyKeys } from "./parties";

export const eventKeys = {
  list: (tenantId: string) => ["tenants", tenantId, "events"] as const,
  // Below the list, so a change of the guest list also makes the replies old.
  replies: (tenantId: string, eventId: string) =>
    [...eventKeys.list(tenantId), eventId, "replies"] as const,
};

export async function addEvent(tenantId: string, body: EventBody) {
  const { data } = await createEvent({ path: { tenant_id: tenantId }, body });
  return data;
}

export async function saveEvent(tenantId: string, eventId: string, body: EventBody) {
  const { data } = await updateEvent({ path: { tenant_id: tenantId, event_id: eventId }, body });
  return data;
}

export async function removeEvent(tenantId: string, eventId: string) {
  await deleteEvent({ path: { tenant_id: tenantId, event_id: eventId } });
  return null;
}

export async function changeInvites(tenantId: string, eventId: string, body: InvitesBody) {
  const { data } = await updateEventInvites({
    path: { tenant_id: tenantId, event_id: eventId },
    body,
  });
  return data;
}

export async function saveQuestions(tenantId: string, eventId: string, body: QuestionsBody) {
  const { data } = await saveEventQuestions({
    path: { tenant_id: tenantId, event_id: eventId },
    body,
  });
  return data;
}

// A save of questions replaces the full list. So the form compares with the event and the
// replies as they are now in the API, not as they are in the cache.
export async function loadEventNow(tenantId: string, eventId: string) {
  const { data: events } = await listEvents({ path: { tenant_id: tenantId } });
  const event = events.find(({ id }) => id === eventId);
  // The API has no replies for a deleted event.
  if (!event) return { events, event, replies: [] };
  const { data: replies } = await listReplies({
    path: { tenant_id: tenantId, event_id: eventId },
  });
  return { events, event, replies };
}

type EventsLoad = {
  /** Load the list again for each new use of the query. */
  fresh?: boolean;
};

export function eventsOptions(tenantId: string, { fresh }: EventsLoad = {}) {
  return queryOptions({
    queryKey: eventKeys.list(tenantId),
    queryFn: async () => {
      const { data } = await listEvents({ path: { tenant_id: tenantId } });
      return data;
    },
    ...(fresh && { staleTime: 0 }),
  });
}

export function useEvents(tenantId: string, load?: EventsLoad) {
  return useQuery(eventsOptions(tenantId, load));
}

// The list loads again also after an error. A different member can delete the event.
// `exact` keeps the replies out. A deleted event has no replies to load.
const reload = (queryClient: QueryClient, tenantId: string) => () =>
  queryClient.invalidateQueries({ queryKey: eventKeys.list(tenantId), exact: true });

export function useAddEvent(tenantId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: EventBody) => addEvent(tenantId, body),
    onSettled: reload(queryClient, tenantId),
  });
}

export function useSaveEvent(tenantId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ eventId, body }: { eventId: string; body: EventBody }) =>
      saveEvent(tenantId, eventId, body),
    onSettled: reload(queryClient, tenantId),
  });
}

export function removeEventOptions(queryClient: QueryClient, tenantId: string) {
  return {
    mutationFn: (eventId: string) => removeEvent(tenantId, eventId),
    onSettled: reload(queryClient, tenantId),
  };
}

export function useDeleteEvent(tenantId: string) {
  const queryClient = useQueryClient();
  return useMutation(removeEventOptions(queryClient, tenantId));
}

// The page shows the saved questions, with their new IDs, also before the next load.
export function saveQuestionsOptions(queryClient: QueryClient, tenantId: string, eventId: string) {
  const queryKey = eventKeys.list(tenantId);
  return {
    mutationFn: (body: QuestionsBody) => saveQuestions(tenantId, eventId, body),
    onSuccess: async (saved: WeddingEvent) => {
      // A load that started before the save has the old questions.
      await queryClient.cancelQueries({ queryKey, exact: true });
      queryClient.setQueryData<WeddingEvent[]>(queryKey, (events) =>
        events?.map((event) => (event.id === saved.id ? saved : event)),
      );
    },
    // A save can delete answers.
    onSettled: () =>
      Promise.all([
        reload(queryClient, tenantId)(),
        queryClient.invalidateQueries({ queryKey: eventKeys.replies(tenantId, eventId) }),
      ]),
  };
}

export function useSaveQuestions(tenantId: string, eventId: string) {
  const queryClient = useQueryClient();
  return useMutation(saveQuestionsOptions(queryClient, tenantId, eventId));
}

/** The list of events with the change of one event applied. */
export function applyInvites(
  events: WeddingEvent[],
  eventId: string,
  { add, remove }: InvitesBody,
): WeddingEvent[] {
  return events.map((event) => {
    if (event.id !== eventId) return event;
    const ids = new Set([...event.guest_ids, ...add]);
    for (const id of remove) ids.delete(id);
    return { ...event, guest_ids: [...ids] };
  });
}

// The page shows a change at once. A failed save undoes only the IDs of that save, so
// a later change stays.
export function invitesOptions(queryClient: QueryClient, tenantId: string, eventId: string) {
  const queryKey = eventKeys.list(tenantId);
  const mutationKey = [...queryKey, "invites"];
  const apply = (change: InvitesBody) =>
    queryClient.setQueryData<WeddingEvent[]>(
      queryKey,
      (events) => events && applyInvites(events, eventId, change),
    );
  return {
    mutationKey,
    // One save at a time for an event, so the API gets the clicks in their order.
    scope: { id: [...mutationKey, eventId].join("/") },
    mutationFn: (change: InvitesBody) => changeInvites(tenantId, eventId, change),
    onMutate: async (change: InvitesBody) => {
      await queryClient.cancelQueries({ queryKey, exact: true });
      apply(change);
    },
    onError: (_: unknown, { add, remove }: InvitesBody) => {
      apply({ add: remove, remove: add });
      // A different member can remove a guest. The old list would fail each time.
      void queryClient.invalidateQueries({ queryKey: partyKeys.list(tenantId) });
    },
    onSettled: () => {
      // The API deletes the reply of a removed invite.
      const replies = queryClient.invalidateQueries({
        queryKey: eventKeys.replies(tenantId, eventId),
      });
      // A load during a different save would remove its change from the page.
      if (queryClient.isMutating({ mutationKey }) > 1) return replies;
      return Promise.all([replies, queryClient.invalidateQueries({ queryKey, exact: true })]);
    },
  };
}

export function useChangeInvites(tenantId: string, eventId: string) {
  const queryClient = useQueryClient();
  return useMutation(invitesOptions(queryClient, tenantId, eventId));
}
