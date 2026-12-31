import {
  Button,
  Group,
  Loader,
  Paper,
  Stack,
  Tabs,
  Text,
  TextInput,
  Title,
  VisuallyHidden,
} from "@mantine/core";
import { useForm } from "@mantine/form";
import { getRouteApi } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { errorMessage, useSaveSiteSettings, useSite, useTenant } from "../api";
import { AppAlert } from "../components/AppAlert";
import { AccessSettings } from "../site/AccessSettings";
import { SiteEditor, type WebsiteTab } from "../site/SiteEditor";
import type { Site } from "../api";
import { normalizeSlug, slugChanged, slugError, slugFromText } from "../slug";

const route = getRouteApi("/w/$tenantId/website");

export function WebsitePage() {
  const { tenantId } = route.useParams();
  return (
    <Stack>
      {/* The key gives each wedding a new form. */}
      <WebsiteSettings key={tenantId} tenantId={tenantId} />
    </Stack>
  );
}

function WebsiteSettings({ tenantId }: { tenantId: string }) {
  // The editor must not start with an old draft from the cache.
  const site = useSite(tenantId, { refetchOnMount: "always" });
  const tenant = useTenant(tenantId);
  const [tab, setTab] = useState<WebsiteTab>("pages");

  // `null` is data: the wedding has no site. `undefined` shows that the site did not load yet.
  // A failed background refresh keeps the data. It must not remove the editor.
  const title = <Title order={2}>Website</Title>;
  if (site.data === undefined || !tenant.data) {
    const error = site.error ?? tenant.error;
    return (
      <>
        {title}
        {error ? (
          <AppAlert kind="error" title="Could not load the website">
            {errorMessage(error)}
          </AppAlert>
        ) : (
          <Loader />
        )}
      </>
    );
  }
  if (!site.isFetchedAfterMount) return <Loader />;
  const linkForm = <LinkForm tenantId={tenantId} site={site.data} weddingName={tenant.data.name} />;
  // A wedding without a site has only one task, so it has no tabs.
  if (!site.data) {
    return (
      <Stack maw={600}>
        {title}
        {linkForm}
      </Stack>
    );
  }
  return (
    // WARNING: Keep `display-none`. The default mode stops the effects of a hidden panel,
    // and the editor must continue to save and keep the state of its text editors.
    <Tabs
      value={tab}
      onChange={(value) => setTab(value as WebsiteTab)}
      keepMounted
      keepMountedMode="display-none"
    >
      {/* The header shows the page, so the title is only for a screen reader. */}
      <VisuallyHidden>{title}</VisuallyHidden>
      <SiteEditor
        tenantId={tenantId}
        site={site.data}
        weddingName={tenant.data.name}
        tab={tab}
        settings={
          <Stack>
            <Paper withBorder p="md">
              <Stack>{linkForm}</Stack>
            </Paper>
            <Paper withBorder p="md">
              <AccessSettings tenantId={tenantId} site={site.data} />
            </Paper>
          </Stack>
        }
      />
    </Tabs>
  );
}

function LinkForm({
  tenantId,
  site,
  weddingName,
}: {
  tenantId: string;
  site: Site | null;
  weddingName: string;
}) {
  const save = useSaveSiteSettings(tenantId);
  const form = useForm({
    // The warning below the field must change with each character.
    mode: "controlled",
    initialValues: { slug: site?.slug ?? slugFromText(weddingName) },
    validate: { slug: (value) => slugError(normalizeSlug(value)) },
  });

  const showSaved = (slug: string) => {
    form.setValues({ slug });
    form.resetDirty({ slug });
  };

  // A different member can change the link. An unsaved edit must stay.
  useEffect(() => {
    if (site && !form.isDirty()) showSaved(site.slug);
  }, [site?.slug]);

  // The API changes the link before the save, so the field must show the saved value.
  // The effect does not change a form with an edit, so the save must show the new value.
  const onSubmit = form.onSubmit(({ slug }) =>
    save.mutate({ slug: normalizeSlug(slug) }, { onSuccess: (saved) => showSaved(saved.slug) }),
  );

  return (
    <form onSubmit={onSubmit}>
      <Stack>
        {save.isError && (
          <AppAlert kind="error" title="Could not save the link">
            {errorMessage(save.error)}
          </AppAlert>
        )}
        <TextInput
          label="Website link"
          description={
            slugChanged(form.getValues().slug, site?.slug)
              ? "Links you already sent will stop working."
              : undefined
          }
          leftSection={
            <Text size="sm" c="dimmed">
              dearest.rsvp/to/
            </Text>
          }
          leftSectionWidth={128}
          leftSectionPointerEvents="none"
          readOnly={save.isPending}
          {...form.getInputProps("slug")}
        />
        <Group>
          <Button type="submit" variant={site ? "default" : "filled"} loading={save.isPending}>
            {site ? "Save link" : "Create website"}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
