import { Anchor, Button, Group, Loader, Stack, Text, TextInput, Title } from "@mantine/core";
import { useForm } from "@mantine/form";
import { getRouteApi } from "@tanstack/react-router";
import { errorMessage, useSaveSiteSettings, useSite, useTenant } from "../api";
import { AppAlert } from "../components/AppAlert";
import type { Site } from "../api";
import { siteUrl, slugError, weddingSlug } from "../slug";

const route = getRouteApi("/w/$tenantId/website");

// The API does the same change to a slug before it saves the slug.
function normalizeSlug(value: string): string {
  return value.trim().toLowerCase();
}

export function WebsitePage() {
  const { tenantId } = route.useParams();
  return (
    <Stack maw={600}>
      <Title order={2}>Website</Title>
      {/* The key gives each wedding a new form. */}
      <WebsiteSettings key={tenantId} tenantId={tenantId} />
    </Stack>
  );
}

function WebsiteSettings({ tenantId }: { tenantId: string }) {
  const site = useSite(tenantId);
  const tenant = useTenant(tenantId);
  const error = site.error ?? tenant.error;

  if (error) {
    return (
      <AppAlert kind="error" title="Could not load the website">
        {errorMessage(error)}
      </AppAlert>
    );
  }
  // `null` is data: the wedding has no site. `undefined` shows that the site did not load yet.
  if (site.data === undefined || !tenant.data) return <Loader />;
  return <AddressForm tenantId={tenantId} site={site.data} weddingName={tenant.data.name} />;
}

function AddressForm({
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
    initialValues: { slug: site?.slug ?? weddingSlug(weddingName) },
    validate: { slug: (value) => slugError(normalizeSlug(value)) },
  });

  const onSubmit = form.onSubmit(({ slug }) => save.mutate({ slug: normalizeSlug(slug) }));

  return (
    <>
      <form onSubmit={onSubmit}>
        <Stack>
          {save.isError && (
            <AppAlert kind="error" title="Could not save the address">
              {errorMessage(save.error)}
            </AppAlert>
          )}
          <TextInput
            label="Website address"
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
              {site ? "Save address" : "Create website"}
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
