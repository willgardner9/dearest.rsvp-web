import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createParties,
  deleteParty,
  listParties,
  updateParty,
  type NewParty,
  type UpdatePartyBody,
} from "./generated";

export const partyKeys = {
  list: (tenantId: string) => ["tenants", tenantId, "parties"] as const,
};

export async function addParties(tenantId: string, parties: NewParty[]) {
  const { data } = await createParties({ path: { tenant_id: tenantId }, body: { parties } });
  return data;
}

export function useParties(tenantId: string) {
  return useQuery({
    queryKey: partyKeys.list(tenantId),
    queryFn: async () => {
      const { data } = await listParties({ path: { tenant_id: tenantId } });
      return data;
    },
  });
}

export function useAddParties(tenantId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (parties: NewParty[]) => addParties(tenantId, parties),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: partyKeys.list(tenantId) }),
  });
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

export function useSaveParty(tenantId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ partyId, body }: { partyId: string; body: UpdatePartyBody }) =>
      saveParty(tenantId, partyId, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: partyKeys.list(tenantId) }),
  });
}

export function useDeleteParty(tenantId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (partyId: string) => removeParty(tenantId, partyId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: partyKeys.list(tenantId) }),
  });
}
