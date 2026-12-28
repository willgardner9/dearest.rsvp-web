import type { SiteDocument } from "@dearest/blocks";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useBlocker } from "@tanstack/react-router";
import { useCallback, useRef, useState } from "react";
import { fetchSite, publishSite, saveSiteDraft, siteKeys } from "../api/sites";
import type { Site, SiteVersions } from "../api/generated";
import { createDraftSaver, type SaveState } from "./draftSaver";

/**
 * The React state of the draft editor. `site` and `document` give only the first
 * values. After that, the hook owns the document.
 */
export function useDraftEditor(tenantId: string, site: Site, initialDocument: SiteDocument) {
  const queryClient = useQueryClient();
  const [document, setDocument] = useState(initialDocument);
  // The newest document. Two edits in one event must both apply.
  const latest = useRef(initialDocument);
  const [versions, setVersions] = useState<SiteVersions>(() => ({
    updated_at: site.updated_at,
    published_at: site.published_at,
  }));
  const [saveState, setSaveState] = useState<SaveState>({ kind: "saved" });

  // The saver sends no request before a change, so a second call in StrictMode is safe.
  const [saver] = useState(() =>
    createDraftSaver({
      versions,
      save: (input) => saveSiteDraft(tenantId, input),
      publish: (input) => publishSite(tenantId, input),
      onState: setSaveState,
      onVersions: (next, draft) => {
        setVersions(next);
        queryClient.setQueryData<Site | null>(siteKeys.detail(tenantId), (cached) =>
          cached ? { ...cached, ...next, ...(draft && { draft }) } : cached,
        );
      },
    }),
  );

  const edit = useCallback(
    (change: (document: SiteDocument) => SiteDocument) => {
      const next = change(latest.current);
      if (next === latest.current) return;
      latest.current = next;
      setDocument(next);
      saver.change(next);
    },
    [saver],
  );

  // The data is the document that the guests see. It is `null` if the save failed.
  const publish = useMutation({
    // Without a connection, show an error. Do not wait and publish later.
    networkMode: "always",
    mutationFn: async () => {
      const sent = latest.current;
      return (await saver.publish()) ? sent : null;
    },
  });

  useBlocker({
    shouldBlockFn: async () => {
      if (await saver.flush()) return false;
      return !window.confirm("Your last changes are not saved. Leave the page?");
    },
    enableBeforeUnload: () => saver.state().kind !== "saved",
  });

  return {
    document,
    edit,
    versions,
    saveState,
    retry: () => void saver.flush(),
    publish,
    /** Gets the site again. The caller makes a new editor with the result. */
    reload: () =>
      queryClient.fetchQuery({
        queryKey: siteKeys.detail(tenantId),
        queryFn: () => fetchSite(tenantId),
        staleTime: 0,
        networkMode: "always",
      }),
  };
}
