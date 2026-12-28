import { isEmptyRichText, parseBlock, type SiteBlock, type TextContent } from "@dearest/blocks";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ActionIcon, Card, Group, Stack, Text } from "@mantine/core";
import { DotsSixVerticalIcon, TrashIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { TextBlockForm } from "./TextBlockForm";

// A block that the builder cannot read can have content, so it is not empty.
function isEmptyBlock(block: SiteBlock): boolean {
  const parsed = parseBlock(block);
  return (
    parsed !== null && parsed.content.heading.trim() === "" && isEmptyRichText(parsed.content.body)
  );
}

export function BlockCard({
  block,
  position,
  autoFocus,
  disabled,
  onChange,
  onRemove,
}: {
  block: SiteBlock;
  /** The position on the page. The first block has 1. */
  position: number;
  autoFocus: boolean;
  disabled: boolean;
  onChange: (changes: Partial<TextContent>) => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition } =
    useSortable({ id: block.id, disabled });
  // The form reads the block only one time. It must not close during an edit.
  const [initial] = useState(() => parseBlock(block));

  const remove = () => {
    if (isEmptyBlock(block) || window.confirm("Remove this text block?")) onRemove();
  };

  return (
    <Card
      withBorder
      padding="sm"
      ref={setNodeRef}
      // `Translate` does not change the size of a card with a different height.
      style={{ transform: CSS.Translate.toString(transform), transition, overflow: "visible" }}
    >
      <Stack gap="sm">
        <Group justify="space-between">
          <ActionIcon
            ref={setActivatorNodeRef}
            variant="subtle"
            color="gray"
            aria-label={`Move text block ${position}`}
            style={{ cursor: "grab", touchAction: "none" }}
            {...attributes}
            {...listeners}
          >
            <DotsSixVerticalIcon size={20} aria-hidden="true" />
          </ActionIcon>
          <ActionIcon
            variant="subtle"
            color="red"
            aria-label={`Remove text block ${position}`}
            onClick={remove}
          >
            <TrashIcon size={18} aria-hidden="true" />
          </ActionIcon>
        </Group>
        {initial ? (
          <TextBlockForm
            initialContent={initial.content}
            autoFocus={autoFocus}
            disabled={disabled}
            onChange={onChange}
          />
        ) : (
          <Text size="sm" c="dimmed">
            This block cannot be edited here. Guests do not see it.
          </Text>
        )}
      </Stack>
    </Card>
  );
}
