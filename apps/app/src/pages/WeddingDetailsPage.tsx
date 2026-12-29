import { Button, Group, Loader, Stack, Text, TextInput, Title } from "@mantine/core";
import { useForm } from "@mantine/form";
import { getRouteApi } from "@tanstack/react-router";
import { useEffect } from "react";
import { errorMessage, useSaveTenant, useTenant } from "../api";
import type { Tenant } from "../api";
import { AppAlert } from "../components/AppAlert";
import { weddingDateError, weddingNameError } from "../weddingDetails";

const route = getRouteApi("/w/$tenantId/details");

export function WeddingDetailsPage() {
  const { tenantId } = route.useParams();
  return (
    <Stack maw={600}>
      <Title order={2}>Wedding details</Title>
      {/* The key gives each wedding a new form. */}
      <WeddingDetails key={tenantId} tenantId={tenantId} />
    </Stack>
  );
}

function WeddingDetails({ tenantId }: { tenantId: string }) {
  const tenant = useTenant(tenantId);

  // A failed background refresh keeps the data. It must not remove the form.
  if (!tenant.data) {
    if (!tenant.error) return <Loader />;
    return (
      <AppAlert kind="error" title="Could not load the wedding details">
        {errorMessage(tenant.error)}
      </AppAlert>
    );
  }
  return <DetailsForm tenantId={tenantId} tenant={tenant.data} />;
}

// A date input uses "" for no date.
function formValues(tenant: Tenant) {
  return { name: tenant.name, date: tenant.wedding_date ?? "" };
}

function DetailsForm({ tenantId, tenant }: { tenantId: string; tenant: Tenant }) {
  const save = useSaveTenant(tenantId);
  const form = useForm({
    initialValues: formValues(tenant),
    validate: { name: weddingNameError, date: weddingDateError },
  });

  const showSaved = (saved: Tenant) => {
    const values = formValues(saved);
    form.setValues(values);
    form.resetDirty(values);
  };

  // A different member can change the saved values. An unsaved edit must stay.
  useEffect(() => {
    if (!form.isDirty()) showSaved(tenant);
  }, [tenant.name, tenant.wedding_date]);

  const onSubmit = form.onSubmit(({ name, date }) => {
    // The API trims the name, so the field must show the saved value.
    // The effect does not change a form with an edit, so the save must show the new values.
    save.mutate({ name, wedding_date: date || null }, { onSuccess: showSaved });
  });

  return (
    // An edit removes the message of the last save. A reset must not stop a save that runs.
    <form onSubmit={onSubmit} onChange={() => !save.isPending && save.reset()}>
      <Stack>
        {save.isError && (
          <AppAlert kind="error" title="Could not save the wedding details">
            {errorMessage(save.error)}
          </AppAlert>
        )}
        <TextInput
          label="Wedding name"
          required
          readOnly={save.isPending}
          {...form.getInputProps("name")}
        />
        <TextInput
          label="Wedding date"
          type="date"
          min="2000-01-01"
          max="2100-12-31"
          readOnly={save.isPending}
          {...form.getInputProps("date")}
        />
        <Text size="sm" c="dimmed">
          Link previews show the name and the date, also when the website has a password.
        </Text>
        <Group>
          <Button type="submit" loading={save.isPending}>
            Save
          </Button>
          {save.isSuccess && (
            <Text role="status" size="sm">
              Saved. Guests see the change in 30 seconds or less.
            </Text>
          )}
        </Group>
      </Stack>
    </form>
  );
}
