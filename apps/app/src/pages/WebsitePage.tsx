import { Anchor, Button, Group, Loader, Stack, Text, TextInput, Title } from "@mantine/core";
import { useForm } from "@mantine/form";
import { getRouteApi } from "@tanstack/react-router";
import { errorMessage, useSaveSiteSettings, useSite, useTenant } from "../api";
import { AppAlert } from "../components/AppAlert";
import { AccessSettings } from "../site/AccessSettings";
import { SiteEditor } from "../site/SiteEditor";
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
  return (
    <>
      <Stack maw={600}>
        <LinkForm tenantId={tenantId} site={site.data} weddingName={tenant.data.name} />
        {site.data && <AccessSettings tenantId={tenantId} site={site.data} />}
      </Stack>
      {site.data && (
        <SiteEditor tenantId={tenantId} site={site.data} weddingName={tenant.data.name} />
      )}
    </>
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
