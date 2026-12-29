import { useRef, type Ref } from "react";
import { flushSync } from "react-dom";
import {
  ActionIcon,
  Anchor,
  AppShell,
  Avatar,
  Badge,
  Burger,
  Combobox,
  Divider,
  Group,
  Image,
  Menu,
  NavLink,
  Text,
  UnstyledButton,
} from "@mantine/core";
import { useDisclosure, useLocalStorage } from "@mantine/hooks";
import {
  ArrowSquareOutIcon,
  CalendarHeartIcon,
  GlobeIcon,
  HouseIcon,
  SidebarSimpleIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import { Link, getRouteApi, Outlet, useNavigate } from "@tanstack/react-router";
import { useLogout, useMe, useSite } from "../api";
import { GUIDE_GROUPS, isStepReady } from "../onboarding/guideContent";
import { STEP_ICONS } from "../onboarding/stepIcons";
import { showSwitcher } from "../routing";
import { headerSlug, siteUrl } from "../slug";
import { NavItemLink } from "./NavItemLink";
import classes from "./WeddingLayout.module.css";

const route = getRouteApi("/w/$tenantId");

function SidebarToggle({
  ref,
  expanded,
  onClick,
}: {
  ref: Ref<HTMLButtonElement>;
  expanded: boolean;
  onClick: () => void;
}) {
  return (
    <ActionIcon
      ref={ref}
      visibleFrom="sm"
      variant="subtle"
      color="stone"
      onClick={onClick}
      aria-label="Toggle sidebar"
      aria-expanded={expanded}
    >
      <SidebarSimpleIcon size={20} />
    </ActionIcon>
  );
}

export function WeddingLayout() {
  const { tenantId } = route.useParams();
  const navigate = useNavigate();
  const { data: me } = useMe();
  const logout = useLogout();
  const [opened, { toggle, close }] = useDisclosure();
  // The browser keeps the choice. The first render reads it, so the sidebar does not move.
  const [collapsed, setCollapsed] = useLocalStorage({
    key: "dearest.sidebar-collapsed",
    defaultValue: false,
    getInitialValueInEffect: false,
  });
  const showButton = useRef<HTMLButtonElement>(null);
  const hideButton = useRef<HTMLButtonElement>(null);
  // The button that the couple used goes away, so the other button gets the focus.
  const setSidebar = (next: boolean) => {
    flushSync(() => setCollapsed(next));
    (next ? showButton : hideButton).current?.focus();
  };
  const current = me?.memberships.find((m) => m.tenant_id === tenantId);
  const { data: site } = useSite(tenantId);
  const slug = current ? headerSlug(site, current.tenant_name) : "";
  const address = (
    <>
      <GlobeIcon size={14} aria-hidden style={{ flexShrink: 0 }} />
      <Text size="sm" truncate>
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
    <AppShell
      header={{ height: 64 }}
      navbar={{
        width: 260,
        breakpoint: "sm",
        collapsed: { mobile: !opened, desktop: collapsed },
      }}
      padding="md"
    >
      <AppShell.Header>
        <Group h="100%" px="md" wrap="nowrap">
          {collapsed && (
            <SidebarToggle ref={showButton} expanded={false} onClick={() => setSidebar(false)} />
          )}
          <Burger
            opened={opened}
            onClick={toggle}
            hiddenFrom="sm"
            size="sm"
            aria-label="Toggle navigation"
          />
          <Group gap="md" wrap="nowrap" align="center" style={{ minWidth: 0 }}>
            <Link to="/" aria-label="Dearest home" style={{ display: "flex", flexShrink: 0 }}>
              <Image src="/dearest-color.svg" alt="Dearest" h={20} w="auto" />
            </Link>
            {/* The address of the wedding website. It also shows a planner which wedding is open. */}
            {slug && (
              <>
                <Divider orientation="vertical" h={20} style={{ alignSelf: "center" }} />
                {site ? (
                  <Anchor
                    href={siteUrl(site.slug)}
                    target="_blank"
                    rel="noopener noreferrer"
                    c="stone.7"
                    className={classes.address}
                    title={current?.tenant_name}
                  >
                    {address}
                    <ArrowSquareOutIcon size={14} aria-hidden style={{ flexShrink: 0 }} />
                  </Anchor>
                ) : (
                  <div className={classes.address} title={current?.tenant_name}>
                    {address}
                  </div>
                )}
              </>
            )}
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar
        bg="white"
        className={classes.navbar}
        data-collapsed={collapsed || undefined}
      >
        <AppShell.Section px="md" pt="xs" visibleFrom="sm">
          <Group justify="flex-end">
            <SidebarToggle ref={hideButton} expanded onClick={() => setSidebar(true)} />
          </Group>
        </AppShell.Section>

        <AppShell.Section grow p="md" pt={{ base: "md", sm: 4 }}>
          <NavItemLink
            to="/w/$tenantId"
            params={{ tenantId }}
            label="Home"
            leftSection={<HouseIcon size={18} />}
            classNames={{ root: classes.navItem, section: classes.navIcon }}
            activeOptions={{ exact: true }}
            activeProps={{ active: true }}
            onClick={close}
          />
          {GUIDE_GROUPS.map((group) => (
            <div key={group.id}>
              <Text size="xs" fw={600} c="dimmed" tt="uppercase" mt="lg" mb="xs" px="sm">
                {group.navTitle}
              </Text>
              {group.steps.map((step) => {
                const StepIcon = STEP_ICONS[step.id];
                // The Website page is the only page of a ready step.
                if (isStepReady(step.id)) {
                  return (
                    <NavItemLink
                      key={step.id}
                      to="/w/$tenantId/website"
                      params={{ tenantId }}
                      label={step.navLabel}
                      leftSection={<StepIcon size={18} />}
                      classNames={{ root: classes.navItem, section: classes.navIcon }}
                      activeProps={{ active: true }}
                      onClick={close}
                    />
                  );
                }
                // Not a link until the feature ships. A div is not focusable, so a keyboard user skips it.
                return (
                  <NavLink
                    key={step.id}
                    component="div"
                    disabled
                    aria-disabled
                    label={step.navLabel}
                    leftSection={<StepIcon size={18} />}
                    rightSection={
                      <Badge variant="light" color="stone" size="xs">
                        Soon
                      </Badge>
                    }
                    classNames={{ root: classes.navItem, section: classes.navIcon }}
                  />
                );
              })}
            </div>
          ))}
          <Text size="xs" fw={600} c="dimmed" tt="uppercase" mt="lg" mb="xs" px="sm">
            Settings
          </Text>
          <NavItemLink
            to="/w/$tenantId/details"
            params={{ tenantId }}
            label="Wedding details"
            leftSection={<CalendarHeartIcon size={18} />}
            classNames={{ root: classes.navItem, section: classes.navIcon }}
            activeProps={{ active: true }}
            onClick={close}
          />
          <NavItemLink
            to="/w/$tenantId/members"
            params={{ tenantId }}
            label="Members"
            leftSection={<UsersIcon size={18} />}
            classNames={{ root: classes.navItem, section: classes.navIcon }}
            activeProps={{ active: true }}
            onClick={close}
          />
        </AppShell.Section>

        <AppShell.Section p="xs" style={{ borderTop: "1px solid var(--mantine-color-stone-2)" }}>
          <Menu position="top-start" width={220}>
            <Menu.Target>
              <UnstyledButton aria-label="User menu" className={classes.userButton}>
                <Group wrap="nowrap" gap="xs">
                  <Avatar
                    size="sm"
                    name={me?.user.name}
                    color="rose"
                    variant="light"
                    styles={{ placeholder: { color: "var(--mantine-color-rose-9)" } }}
                  />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <Text size="sm" fw={500} truncate>
                      {me?.user.name}
                    </Text>
                    <Text size="xs" c="dimmed" truncate>
                      {me?.user.email}
                    </Text>
                  </div>
                  <Combobox.Chevron />
                </Group>
              </UnstyledButton>
            </Menu.Target>
            <Menu.Dropdown>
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
                          void navigate({ to: "/w/$tenantId", params: { tenantId: m.tenant_id } });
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
        </AppShell.Section>
      </AppShell.Navbar>

      <AppShell.Main>
        <Outlet />
      </AppShell.Main>
    </AppShell>
  );
}
