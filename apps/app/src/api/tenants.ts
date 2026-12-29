import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { refreshMeAfterSuccess } from "./auth";
import { createTenant, getTenant, listMembers, updateTenant } from "./generated";

// `null` removes the date.
export type TenantDetails = { name: string; wedding_date: string | null };

export const tenantKeys = {
  all: ["tenants"] as const,
  detail: (tenantId: string) => ["tenants", tenantId] as const,
  members: (tenantId: string) => ["tenants", tenantId, "members"] as const,
};

export function useTenant(tenantId: string) {
  return useQuery({
    queryKey: tenantKeys.detail(tenantId),
    queryFn: async () => {
      const { data } = await getTenant({ path: { tenant_id: tenantId } });
      return data;
    },
  });
}

export function useMembers(tenantId: string) {
  return useQuery({
    queryKey: tenantKeys.members(tenantId),
    queryFn: async () => {
      const { data } = await listMembers({ path: { tenant_id: tenantId } });
      return data;
    },
  });
}

export function useCreateTenant() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { name: string }) => {
      const { data } = await createTenant({ body: input });
      return data;
    },
    onSuccess: () => refreshMeAfterSuccess(queryClient),
  });
}

export async function saveTenant(tenantId: string, input: TenantDetails) {
  const { data } = await updateTenant({ path: { tenant_id: tenantId }, body: input });
  return data;
}

export function useSaveTenant(tenantId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: TenantDetails) => saveTenant(tenantId, input),
    onSuccess: (tenant) => {
      // Do not invalidate this key. It is a prefix of the key of the site.
      queryClient.setQueryData(tenantKeys.detail(tenantId), tenant);
      // The menus read the name from `me`.
      return refreshMeAfterSuccess(queryClient);
    },
  });
}
