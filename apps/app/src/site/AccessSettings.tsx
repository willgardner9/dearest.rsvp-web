import { Button, CopyButton, Group, Radio, Stack, Text, TextInput } from "@mantine/core";
import { useForm } from "@mantine/form";
import { useEffect } from "react";
import { errorMessage, useSaveSiteSettings } from "../api";
import type { Site, SiteSettings } from "../api";
import { AppAlert } from "../components/AppAlert";
import { passwordError } from "./access";

type Level = NonNullable<SiteSettings["security_level"]>;

// A site with the level `pin` selects no option.
function formValues(site: Site) {
  const level: Level | "" = site.security_level === "pin" ? "" : site.security_level;
  return { level, password: site.password ?? "" };
}

export function AccessSettings({ tenantId, site }: { tenantId: string; site: Site }) {
  const save = useSaveSiteSettings(tenantId);
  const form = useForm({
    initialValues: formValues(site),
    validate: {
      password: (value, values) => (values.level === "password" ? passwordError(value) : null),
    },
  });
  const { level, password } = form.getValues();

  const showSaved = (saved: Site) => {
    const values = formValues(saved);
    form.setValues(values);
    form.resetDirty(values);
  };

  // A different member can change the saved values. An unsaved edit must stay.
  useEffect(() => {
    if (!form.isDirty()) showSaved(site);
  }, [site.security_level, site.password]);

  const onSubmit = form.onSubmit((values) => {
    if (!values.level) return;
    const input: SiteSettings =
      values.level === "open"
        ? { security_level: values.level }
        : { security_level: values.level, password: values.password };
    // The API trims the password, so the field must show the saved value.
    // The effect does not change a form with an edit, so the save must show the new values.
    save.mutate(input, { onSuccess: showSaved });
  });

  return (
    // An edit removes the message of the last save. A reset must not stop a save that runs.
    <form onSubmit={onSubmit} onChange={() => !save.isPending && save.reset()}>
      <Stack>
        {save.isError && (
          <AppAlert kind="error" title="Could not save who can see the website">
            {errorMessage(save.error)}
          </AppAlert>
        )}
        <Radio.Group
          label="Who can see the website"
          readOnly={save.isPending}
          {...form.getInputProps("level")}
        >
          <Stack gap="xs" mt="xs">
            <Radio value="open" label="Anyone with the link" />
            <Radio value="password" label="Only guests with the password" />
          </Stack>
        </Radio.Group>
        {level === "password" && (
          <Group align="flex-end" wrap="nowrap">
            <TextInput
              label="Password"
              description={
                site.security_level === "password"
                  ? "Guests who used the old password must enter the new one."
                  : undefined
              }
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              readOnly={save.isPending}
              style={{ flex: 1 }}
              {...form.getInputProps("password")}
            />
            {/* The button copies only a password that the site has now. */}
            {site.security_level === "password" && password === site.password && (
              <CopyButton value={site.password}>
                {({ copied, copy }) => (
                  <Button variant="default" onClick={copy}>
                    {copied ? "Copied" : "Copy"}
                  </Button>
                )}
              </CopyButton>
            )}
          </Group>
        )}
        <Group>
          <Button type="submit" loading={save.isPending} disabled={!level}>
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
