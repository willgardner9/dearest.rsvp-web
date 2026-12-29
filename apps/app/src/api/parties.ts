import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createParties, listParties, type NewParty } from "./generated";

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
