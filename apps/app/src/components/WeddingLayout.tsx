import {
  Anchor,
  AppShell,
  Avatar,
  Burger,
  Divider,
  Group,
  Image,
  Menu,
  Text,
  UnstyledButton,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { ArrowSquareOutIcon, GlobeIcon } from "@phosphor-icons/react";
import { Link, getRouteApi, Outlet, useNavigate } from "@tanstack/react-router";
import { useLogout, useMe, useSite } from "../api";
import { showSwitcher } from "../routing";
import { headerSlug, siteUrl } from "../slug";
import classes from "./WeddingLayout.module.css";

const route = getRouteApi("/w/$tenantId");

// The pages of the navigation. Add a page here when its feature ships.
const PAGES = [
  { to: "/w/$tenantId", label: "Home", exact: true },
  { to: "/w/$tenantId/events", label: "Events", exact: false },
  { to: "/w/$tenantId/website", label: "Website", exact: false },
  { to: "/w/$tenantId/guests", label: "Guest list", exact: false },
] as const;

export function WeddingLayout() {
  const { tenantId } = route.useParams();
  const navigate = useNavigate();
  const { data: me } = useMe();
  const logout = useLogout();
  const [opened, { toggle, close }] = useDisclosure();
  const current = me?.memberships.find((m) => m.tenant_id === tenantId);
  const { data: site } = useSite(tenantId);
  const slug = current ? headerSlug(site, current.tenant_name) : "";
  const address = (
    <>
      <GlobeIcon size={14} aria-hidden style={{ flexShrink: 0 }} />
      {/* A small screen has no space for the text, so it shows only the globe. */}
      <Text size="sm" truncate visibleFrom="sm">
        <Text span c="dimmed" inherit>
          /to/
        </Text>
        <Text span fw={500} inherit>
          {slug}
        </Text>
      </Text>
    </>
  );

  return (
    <AppShell header={{ height: 64 }} padding="md">
      <AppShell.Header>
        <Group h="100%" px="md" wrap="nowrap">
          {/* A small screen has the pages in a menu. */}
          <Menu opened={opened} onChange={(next) => (next ? toggle() : close())} width={200}>
            <Menu.Target>
              <Burger opened={opened} hiddenFrom="sm" size="sm" aria-label="Toggle navigation" />
            </Menu.Target>
            <Menu.Dropdown>
              {PAGES.map((page) => (
                <Menu.Item
                  key={page.to}
                  renderRoot={(props) => <Link {...props} to={page.to} params={{ tenantId }} />}
                >
                  {page.label}
                </Menu.Item>
              ))}
            </Menu.Dropdown>
          </Menu>
          <Link to="/" aria-label="Dearest home" style={{ display: "flex", flexShrink: 0 }}>
            <Image src="/dearest-color.svg" alt="Dearest" h={20} w="auto" />
          </Link>
          <Group component="nav" gap={4} ml="md" wrap="nowrap" visibleFrom="sm">
            {PAGES.map((page) => (
              <Link
                key={page.to}
                to={page.to}
                params={{ tenantId }}
                activeOptions={{ exact: page.exact }}
                className={classes.navLink}
              >
                {page.label}
              </Link>
            ))}
          </Group>
          <Group gap="sm" wrap="nowrap" ml="auto" style={{ minWidth: 0 }}>
            {/* The address of the wedding website. It also shows a planner which wedding is open. */}
            {slug &&
              (site ? (
                <Anchor
                  href={siteUrl(site.slug)}
                  target="_blank"
                  rel="noopener noreferrer"
                  c="stone.7"
                  className={classes.address}
                  title={current?.tenant_name}
                  aria-label={`Open the website /to/${site.slug}`}
                >
                  {address}
                  <ArrowSquareOutIcon size={14} aria-hidden style={{ flexShrink: 0 }} />
                </Anchor>
              ) : (
                <div className={classes.address} title={current?.tenant_name}>
                  {address}
                </div>
              ))}
            <Divider orientation="vertical" h={20} style={{ alignSelf: "center" }} />
            <Menu position="bottom-end" width={240}>
              <Menu.Target>
                <UnstyledButton aria-label="User menu" className={classes.userButton}>
                  <Avatar
                    size="sm"
                    name={me?.user.name}
                    color="wine"
                    variant="light"
                    styles={{ placeholder: { color: "var(--mantine-color-wine-6)" } }}
                  />
                </UnstyledButton>
              </Menu.Target>
              <Menu.Dropdown>
                <div className={classes.user}>
                  <Text size="sm" fw={500} truncate>
                    {me?.user.name}
                  </Text>
                  <Text size="xs" c="dimmed" truncate>
                    {me?.user.email}
                  </Text>
                </div>
                <Menu.Divider />
                <Menu.Item
                  renderRoot={(props) => (
                    <Link {...props} to="/w/$tenantId/details" params={{ tenantId }} />
                  )}
                >
                  Wedding details
                </Menu.Item>
                <Menu.Item
                  renderRoot={(props) => (
                    <Link {...props} to="/w/$tenantId/members" params={{ tenantId }} />
                  )}
                >
                  Members
                </Menu.Item>
                <Menu.Divider />
                {me && showSwitcher(me) && (
                  <>
                    <Menu.Label>Weddings</Menu.Label>
                    {me.memberships.map((m) => (
                      <Menu.Item
                        key={m.tenant_id}
                        fw={m.tenant_id === tenantId ? 600 : undefined}
                        rightSection={m.tenant_id === tenantId ? "✓" : undefined}
                        onClick={() => {
                          if (m.tenant_id !== tenantId) {
                            void navigate({
                              to: "/w/$tenantId",
                              params: { tenantId: m.tenant_id },
                            });
                          }
                        }}
                      >
                        {m.tenant_name}
                      </Menu.Item>
                    ))}
                    <Menu.Divider />
                  </>
                )}
                <Menu.Item
                  onClick={() =>
                    logout.mutate(undefined, { onSuccess: () => void navigate({ href: "/login" }) })
                  }
                >
                  Log out
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Main>
        <Outlet />
      </AppShell.Main>
    </AppShell>
  );
}
