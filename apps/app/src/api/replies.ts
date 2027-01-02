import { queryOptions, useQuery } from "@tanstack/react-query";
import { eventKeys } from "./events";
import { listReplies } from "./generated";

export function repliesOptions(tenantId: string, eventId: string) {
  return queryOptions({
    queryKey: eventKeys.replies(tenantId, eventId),
    queryFn: async () => {
      const { data } = await listReplies({ path: { tenant_id: tenantId, event_id: eventId } });
      return data;
    },
    // A guest can reply while the page is open.
    staleTime: 0,
  });
}

export function useReplies(tenantId: string, eventId: string) {
  return useQuery(repliesOptions(tenantId, eventId));
}
