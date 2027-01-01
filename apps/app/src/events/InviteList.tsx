import { Badge, Button, Group, Stack, Text } from "@mantine/core";
import type { Guest, InvitesBody, Party, PlusOne } from "../api";
import { isFlat, partyTitle } from "../guests/guestList";
import classes from "./InviteList.module.css";
import { partyState, peopleIds, personClick, setInvited } from "./invites";

type Props = {
  parties: Party[];
  invited: ReadonlySet<string>;
  onChange: (change: InvitesBody) => void;
};

function Tags({ tags }: { tags: string[] }) {
  return tags.map((tag) => (
    <Badge key={tag} variant="light" color="stone" size="sm" tt="none">
      #{tag}
    </Badge>
  ));
}

type ToggleProps = { on: boolean; name: string; label?: string; onClick: () => void };

/** Shows if a person or a party is invited. A click changes it. */
function Toggle({ on, name, label = "Invite", onClick }: ToggleProps) {
  return (
    <Button
      className={classes.toggle}
      variant={on ? "light" : "default"}
      size="compact-sm"
      w={110}
      style={{ flexShrink: 0 }}
      aria-label={on ? `Remove the invite of ${name}` : `${label} ${name}`}
      onClick={onClick}
    >
      {on ? (
        <>
          <span className={classes.invited}>✓ Invited</span>
          <span className={classes.remove}>Remove</span>
        </>
      ) : (
        label
      )}
    </Button>
  );
}

export function InviteList({ parties, invited, onChange }: Props) {
  function person(party: Party, { id, name, tags }: Guest | PlusOne, indent: number) {
    const shownName = name ?? "TBC guest";
    return (
      <Group key={id} className={classes.row} justify="space-between" wrap="nowrap" pl={indent}>
        <Group gap="xs">
          <Text size="sm">{shownName}</Text>
          <Tags tags={tags} />
        </Group>
        <Toggle
          on={invited.has(id)}
          name={shownName}
          onClick={() => onChange(personClick(party, id, invited))}
        />
      </Group>
    );
  }

  return (
    <Stack gap="md">
      {parties.map((party) => {
        if (isFlat(party)) {
          const [guest] = party.guests;
          // A flat party has one row, so the row shows the party tags also.
          return person(party, { ...guest, tags: [...party.tags, ...guest.tags] }, 0);
        }
        const state = partyState(party, invited);
        return (
          <Stack key={party.id} gap={0}>
            <Group className={classes.row} justify="space-between" wrap="nowrap">
              <Group gap="xs">
                <Text size="sm" fw={600}>
                  {partyTitle(party)}
                </Text>
                <Tags tags={party.tags} />
              </Group>
              <Toggle
                on={state === "on"}
                name={partyTitle(party)}
                label={state === "part" ? "Invite rest" : "Invite all"}
                onClick={() => onChange(setInvited(peopleIds(party), state !== "on", invited))}
              />
            </Group>
            {party.guests.flatMap((guest) => [
              person(party, guest, 24),
              ...guest.plus_ones.map((plusOne) => person(party, plusOne, 48)),
            ])}
          </Stack>
        );
      })}
    </Stack>
  );
}
