import {
  Anchor,
  Button,
  Group,
  Loader,
  Paper,
  Stack,
  Tabs,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { useForm } from "@mantine/form";
import { getRouteApi } from "@tanstack/react-router";
import { useState } from "react";
import { errorMessage, useSaveSiteSettings, useSite, useTenant } from "../api";
import { AppAlert } from "../components/AppAlert";
import { AccessSettings } from "../site/AccessSettings";
import { SiteEditor, type WebsiteTab } from "../site/SiteEditor";
import type { Site } from "../api";
import { siteUrl, slugError, slugFromText } from "../slug";

const route = getRouteApi("/w/$tenantId/website");

// The API does the same change to a slug before it saves the slug.
function normalizeSlug(value: string): string {
  return value.trim().toLowerCase();
}

export function WebsitePage() {
  const { tenantId } = route.useParams();
  return (
    <Stack maw={1400}>
      <Title order={2}>Website</Title>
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
  if (site.data === undefined || !tenant.data) {
    const error = site.error ?? tenant.error;
    if (!error) return <Loader />;
    return (
      <AppAlert kind="error" title="Could not load the website">
        {errorMessage(error)}
      </AppAlert>
    );
  }
  if (!site.isFetchedAfterMount) return <Loader />;
  const linkForm = <LinkForm tenantId={tenantId} site={site.data} weddingName={tenant.data.name} />;
  // A wedding without a site has only one task, so it has no tabs.
  if (!site.data) return <Stack maw={600}>{linkForm}</Stack>;
  return (
    // WARNING: Keep `display-none`. The default mode stops the effects of a hidden panel,
    // and the editor must continue to save and keep the state of its text editors.
    <Tabs
      value={tab}
      onChange={(value) => setTab(value as WebsiteTab)}
      keepMounted
      keepMountedMode="display-none"
    >
      <Tabs.List mb="md">
        <Tabs.Tab value="pages">Pages</Tabs.Tab>
        <Tabs.Tab value="theme">Theme</Tabs.Tab>
        <Tabs.Tab value="settings">Settings</Tabs.Tab>
      </Tabs.List>
      <Tabs.Panel value="settings">
        <Stack>
          <Paper withBorder p="md" maw={600}>
            <Stack>{linkForm}</Stack>
          </Paper>
          <Paper withBorder p="md" maw={600}>
            <AccessSettings tenantId={tenantId} site={site.data} />
          </Paper>
        </Stack>
      </Tabs.Panel>
      {/* The editor is for all tabs. It puts its parts in the panels. */}
      <SiteEditor tenantId={tenantId} site={site.data} weddingName={tenant.data.name} tab={tab} />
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
    mode: "uncontrolled",
    initialValues: { slug: site?.slug ?? slugFromText(weddingName) },
    validate: { slug: (value) => slugError(normalizeSlug(value)) },
  });

  const onSubmit = form.onSubmit(({ slug }) => save.mutate({ slug: normalizeSlug(slug) }));

  return (
    <>
      <form onSubmit={onSubmit}>
        <Stack>
          {save.isError && (
            <AppAlert kind="error" title="Could not save the link">
              {errorMessage(save.error)}
            </AppAlert>
          )}
          <TextInput
            label="Website link"
            description={site ? "Links you already sent will stop working." : undefined}
            leftSection={
              <Text size="sm" c="dimmed">
                dearest.rsvp/to/
              </Text>
            }
            leftSectionWidth={128}
            leftSectionPointerEvents="none"
            key={form.key("slug")}
            {...form.getInputProps("slug")}
          />
          <Group>
            <Button type="submit" loading={save.isPending}>
              {site ? "Save link" : "Create website"}
            </Button>
          </Group>
        </Stack>
      </form>
      {site && (
        <Stack gap={4}>
          <Anchor
            href={siteUrl(site.slug)}
            target="_blank"
            rel="noopener noreferrer"
            style={{ overflowWrap: "anywhere" }}
          >
            {siteUrl(site.slug)}
          </Anchor>
          <Text size="sm" c="dimmed">
            Changes can take up to 30 seconds to show.
          </Text>
        </Stack>
      )}
    </>
  );
}
