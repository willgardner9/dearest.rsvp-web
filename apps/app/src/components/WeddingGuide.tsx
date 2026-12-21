import {
  Badge,
  Card,
  Group,
  SimpleGrid,
  Stack,
  Text,
  ThemeIcon,
  type CardProps,
} from "@mantine/core";
import { ArrowBendDownRightIcon } from "@phosphor-icons/react";
import { createLink } from "@tanstack/react-router";
import { forwardRef, type AnchorHTMLAttributes } from "react";
import { GUIDE_GROUPS, guideStep, isStepReady } from "../onboarding/guideContent";
import type { GuideStep } from "../onboarding/guideContent";
import { STEP_ICONS } from "../onboarding/stepIcons";

const MantineCardLink = forwardRef<
  HTMLAnchorElement,
  CardProps & AnchorHTMLAttributes<HTMLAnchorElement>
>((props, ref) => <Card ref={ref} component="a" {...props} />);

// A Mantine Card with typed router links.
const CardLink = createLink(MantineCardLink);

// The guide on the wedding home page. Every member sees the same guide.
// `tenantId` sets only the target of the links.
// A card is not a link until its feature ships.
export function WeddingGuide({ tenantId }: { tenantId: string }) {
  return (
    <Stack gap="xl">
      {GUIDE_GROUPS.map((group) => (
        <Stack key={group.id} gap="sm">
          <Text size="xs" fw={600} c="dimmed" tt="uppercase">
            {group.title}
          </Text>
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
            {group.steps.map((step) => (
              <StepCard key={step.id} step={step} tenantId={tenantId} />
            ))}
          </SimpleGrid>
        </Stack>
      ))}
    </Stack>
  );
}

function StepCard({ step, tenantId }: { step: GuideStep; tenantId: string }) {
  const StepIcon = STEP_ICONS[step.id];
  const ready = isStepReady(step.id);
  const content = (
    <>
      <Group justify="space-between" wrap="nowrap" align="flex-start" mb="md">
        <ThemeIcon variant="light" size={40} radius="md" aria-hidden>
          <StepIcon size={22} />
        </ThemeIcon>
        {!ready && (
          <Badge variant="light" color="stone" size="sm" style={{ flexShrink: 0 }}>
            Coming soon
          </Badge>
        )}
      </Group>
      <Text fw={600}>{step.title}</Text>
      <Text size="sm" c="dimmed" mt={4}>
        {step.description}
      </Text>
      {step.needs.length > 0 && (
        <Group gap={6} mt="md" wrap="nowrap" c="dimmed">
          <ArrowBendDownRightIcon size={14} aria-hidden style={{ flexShrink: 0 }} />
          <Text size="xs">Needs: {step.needs.map((id) => guideStep(id).shortName).join(", ")}</Text>
        </Group>
      )}
    </>
  );

  if (!ready) {
    return (
      <Card withBorder padding="lg" h="100%">
        {content}
      </Card>
    );
  }
  // The Website page is the only page of a ready step.
  // A Card removes the outline, so the class shows the keyboard focus.
  return (
    <CardLink
      to="/w/$tenantId/website"
      params={{ tenantId }}
      className="mantine-focus-auto"
      withBorder
      padding="lg"
      h="100%"
    >
      {content}
    </CardLink>
  );
}
