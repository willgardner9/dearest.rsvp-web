import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import type { ReactNode } from "react";

// A vertical list that the couple puts in order. Each item calls `useSortable`
// with one of the IDs.
export function SortableList({
  ids,
  labelOf,
  onMove,
  onDragging,
  handleHasMenu = false,
  children,
}: {
  ids: string[];
  /** The name of an item for a screen reader. It agrees with the label of the handle. */
  labelOf: (id: string) => string;
  onMove: (id: string, overId: string) => void;
  onDragging: (dragging: boolean) => void;
  /** A click on the handle opens a menu. A drag starts only after the pointer moves. */
  handleHasMenu?: boolean;
  children: ReactNode;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, handleHasMenu ? { activationConstraint: { distance: 5 } } : {}),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      // With a menu, Enter opens the menu, so only Space starts a move.
      ...(handleHasMenu && {
        keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space", "Enter"] },
      }),
    }),
  );

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    onDragging(false);
    if (over) onMove(String(active.id), String(over.id));
  };

  // Without these texts, a screen reader says the IDs of the items.
  const name = (item: { id: string | number }) => labelOf(String(item.id));
  const atStart = (item: { id: string | number }) =>
    `You picked up ${name(item)}. It is at its start position.`;
  const announcements: Announcements = {
    onDragStart: ({ active }) => atStart(active),
    // This also runs immediately after the pick up, with the item over itself.
    onDragOver: ({ active, over }) => {
      if (!over) return `Now ${name(active)} is not over a position.`;
      if (over.id === active.id) return atStart(active);
      return `Now ${name(active)} is at the position of ${name(over)}.`;
    },
    onDragEnd: ({ active, over }) =>
      over && over.id !== active.id
        ? `You dropped ${name(active)} at the position of ${name(over)}.`
        : `You dropped ${name(active)}.`,
    onDragCancel: ({ active }) => `You cancelled the move of ${name(active)}.`,
  };

  return (
    <DndContext
      accessibility={{ announcements }}
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={() => onDragging(true)}
      onDragEnd={onDragEnd}
      onDragCancel={() => onDragging(false)}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  );
}
