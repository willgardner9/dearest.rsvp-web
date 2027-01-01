import { Badge, Checkbox, Group, Stack } from "@mantine/core";
import type { Guest, InvitesBody, Party, PlusOne } from "../api";
import { isFlat, partyTitle } from "../guests/guestList";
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

export function InviteList({ parties, invited, onChange }: Props) {
  function person(party: Party, { id, name, tags }: Guest | PlusOne, indent: number) {
    return (
      <Group key={id} gap="xs" pl={indent}>
        <Checkbox
          label={name ?? "TBC guest"}
          checked={invited.has(id)}
          onChange={() => onChange(personClick(party, id, invited))}
        />
        <Tags tags={tags} />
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
          <Stack key={party.id} gap={6}>
            <Group gap="xs">
              <Checkbox
                fw={600}
                label={partyTitle(party)}
                checked={state === "on"}
                indeterminate={state === "part"}
                onChange={() => onChange(setInvited(peopleIds(party), state !== "on", invited))}
              />
              <Tags tags={party.tags} />
            </Group>
            {party.guests.flatMap((guest) => [
              person(party, guest, 32),
              ...guest.plus_ones.map((plusOne) => person(party, plusOne, 56)),
            ])}
          </Stack>
        );
      })}
    </Stack>
  );
}
