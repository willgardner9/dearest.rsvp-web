import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { toBody } from "../guests/partyForm";
import {
  createParties,
  deleteParty,
  listParties,
  updateParty,
  type NewParty,
  type Party,
  type UpdatePartyBody,
} from "./generated";
import { eventKeys } from "./events";

export const partyKeys = {
  list: (tenantId: string) => ["tenants", tenantId, "parties"] as const,
};

export async function addParties(tenantId: string, parties: NewParty[]) {
  const { data } = await createParties({ path: { tenant_id: tenantId }, body: { parties } });
  return data;
}

type PartiesLoad = {
  /** Load the list again for each new use of the query. */
  fresh?: boolean;
};

async function loadParties(tenantId: string) {
  const { data } = await listParties({ path: { tenant_id: tenantId } });
  return data;
}

export function partiesOptions(tenantId: string, { fresh }: PartiesLoad = {}) {
  return queryOptions({
    queryKey: partyKeys.list(tenantId),
    queryFn: () => loadParties(tenantId),
    ...(fresh && { staleTime: 0 }),
  });
}

export function useParties(tenantId: string, load?: PartiesLoad) {
  return useQuery(partiesOptions(tenantId, load));
}

// A change of a party can change the invites of each event.
function reload(queryClient: QueryClient, tenantId: string) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: partyKeys.list(tenantId) }),
    queryClient.invalidateQueries({ queryKey: eventKeys.list(tenantId) }),
  ]);
}

export function addPartiesOptions(queryClient: QueryClient, tenantId: string) {
  return {
    mutationFn: (parties: NewParty[]) => addParties(tenantId, parties),
    onSuccess: () => reload(queryClient, tenantId),
  };
}

export function useAddParties(tenantId: string) {
  const queryClient = useQueryClient();
  return useMutation(addPartiesOptions(queryClient, tenantId));
}

export async function saveParty(tenantId: string, partyId: string, body: UpdatePartyBody) {
  const { data } = await updateParty({
    path: { tenant_id: tenantId, party_id: partyId },
    body,
  });
  return data;
}

export async function removeParty(tenantId: string, partyId: string) {
  await deleteParty({ path: { tenant_id: tenantId, party_id: partyId } });
  return null;
}

export type PartyChange = (body: UpdatePartyBody) => UpdatePartyBody;

// A save writes the complete party, and a guest can give a name at each moment. So put the
// change on the party as it is now in the API, not as it is in the cache.
async function changeParty(tenantId: string, party: Party, change: PartyChange) {
  const parties = await loadParties(tenantId);
  // For a party that went away, the API gives its usual error.
  const fresh = parties.find(({ id }) => id === party.id) ?? party;
  return saveParty(tenantId, party.id, change(toBody(fresh)));
}

// The list loads again also after an error. A different member can change the party,
// and the next save then needs the new IDs.
export function savePartyOptions(queryClient: QueryClient, tenantId: string) {
  return {
    mutationFn: ({ party, change }: { party: Party; change: PartyChange }) =>
      changeParty(tenantId, party, change),
    onSettled: () => reload(queryClient, tenantId),
  };
}

export function removePartyOptions(queryClient: QueryClient, tenantId: string) {
  return {
    mutationFn: (partyId: string) => removeParty(tenantId, partyId),
    onSettled: () => reload(queryClient, tenantId),
  };
}

export function useSaveParty(tenantId: string) {
  const queryClient = useQueryClient();
  return useMutation(savePartyOptions(queryClient, tenantId));
}

export function useDeleteParty(tenantId: string) {
  const queryClient = useQueryClient();
  return useMutation(removePartyOptions(queryClient, tenantId));
}
