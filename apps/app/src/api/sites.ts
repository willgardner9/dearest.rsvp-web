import type { SiteDocument } from "@dearest/blocks";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getSite,
  publishSite as postSitePublish,
  saveSiteDraft as putSiteDraft,
  updateSiteSettings,
} from "./generated";

// The API does not change a field that is not in the settings.
export type SiteSettings = {
  slug?: string;
  security_level?: "open" | "password";
  password?: string;
};

export const siteKeys = {
  detail: (tenantId: string) => ["tenants", tenantId, "site"] as const,
};

// Gives null before the first save.
export async function fetchSite(tenantId: string) {
  const { data } = await getSite({ path: { tenant_id: tenantId } });
  return data.site;
}

export async function saveSiteSettings(tenantId: string, input: SiteSettings) {
  const { data } = await updateSiteSettings({ path: { tenant_id: tenantId }, body: input });
  return data;
}

// The draft calls are not hooks, because code outside React calls them.
export async function saveSiteDraft(
  tenantId: string,
  input: { draft: SiteDocument; updated_at: string },
) {
  const { data } = await putSiteDraft({ path: { tenant_id: tenantId }, body: input });
  return data;
}

export async function publishSite(tenantId: string, input: { updated_at: string }) {
  const { data } = await postSitePublish({ path: { tenant_id: tenantId }, body: input });
  return data;
}

export function useSite(tenantId: string, options?: { refetchOnMount?: "always" }) {
  return useQuery({
    queryKey: siteKeys.detail(tenantId),
    queryFn: () => fetchSite(tenantId),
    ...options,
  });
}

export function useSaveSiteSettings(tenantId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SiteSettings) => saveSiteSettings(tenantId, input),
    onSuccess: (site) => queryClient.setQueryData(siteKeys.detail(tenantId), site),
  });
}
