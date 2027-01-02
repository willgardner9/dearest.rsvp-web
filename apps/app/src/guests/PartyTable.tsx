import { Table } from "@mantine/core";
import { useState } from "react";
import { useDeleteParty, useSaveParty, type Party, type UpdatePartyBody } from "../api";
import { PartyRows, type Confirm, type RowEdit } from "./PartyRows";

type Props = {
  tenantId: string;
  parties: Party[];
  allTags: string[];
  /** `undefined` while the site loads, `null` with no site. */
  siteSlug: string | null | undefined;
  edit: RowEdit | null;
  onEdit: (edit: RowEdit | null) => void;
};

export function PartyTable({ tenantId, parties, allTags, siteSlug, edit, onEdit }: Props) {
  const save = useSaveParty(tenantId);
  const remove = useDeleteParty(tenantId);
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const saving = save.isPending || remove.isPending;

  function toggle(partyId: string) {
    setClosed((old) => {
      const next = new Set(old);
      if (!next.delete(partyId)) next.add(partyId);
      return next;
    });
  }

  function open(partyId: string) {
    setClosed((old) => new Set([...old].filter((id) => id !== partyId)));
  }

  function startEdit(partyId: string, row: string | null) {
    save.reset();
    remove.reset();
    setConfirm(null);
    if (row !== null) open(partyId);
    onEdit(row === null ? null : { partyId, row });
  }

  function startConfirm(partyId: string, target: string | null) {
    save.reset();
    remove.reset();
    setConfirm(target === null ? null : { partyId, target });
  }

  // A failed save keeps the row in edit, with its text.
  function saveParty(partyId: string, body: UpdatePartyBody) {
    if (saving) return;
    save.mutate(
      { partyId, body },
      {
        onSuccess: () => {
          onEdit(null);
          setConfirm(null);
        },
        onError: () => setConfirm(null),
      },
    );
  }

  return (
    <Table.ScrollContainer minWidth={800}>
      {/* Fixed widths: a party that opens or closes must not move the columns. */}
      <Table verticalSpacing={2} layout="fixed" highlightOnHover>
        <Table.Thead>
          <Table.Tr>
            <Table.Th w="24%">Party and guests</Table.Th>
            <Table.Th>Details</Table.Th>
            <Table.Th w="20%">Tags</Table.Th>
            <Table.Th w={80} />
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {parties.map((party) => (
            <PartyRows
              key={party.id}
              party={party}
              open={!closed.has(party.id)}
              editing={edit?.partyId === party.id ? edit.row : null}
              confirming={confirm?.partyId === party.id ? confirm.target : null}
              locked={edit !== null || saving}
              saving={saving}
              saveError={save.variables?.partyId === party.id ? save.error : null}
              removeError={remove.variables === party.id ? remove.error : null}
              allTags={allTags}
              siteSlug={siteSlug}
              onToggle={() => toggle(party.id)}
              onEdit={(row) => startEdit(party.id, row)}
              onConfirm={(target) => startConfirm(party.id, target)}
              onSave={(body) => saveParty(party.id, body)}
              onDelete={() => remove.mutate(party.id, { onSuccess: () => setConfirm(null) })}
            />
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}
