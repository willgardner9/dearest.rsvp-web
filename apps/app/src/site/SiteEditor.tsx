import { homePage, parseDocument, type SiteDocument } from "@dearest/blocks";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { Button, Fieldset, Group, Stack, Text, Title } from "@mantine/core";
import { PlusIcon } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { errorMessage } from "../api/errors";
import type { Site } from "../api/generated";
import { AppAlert } from "../components/AppAlert";
import { BlockCard } from "./BlockCard";
import {
  addTextBlock,
  hasUnpublishedChanges,
  moveBlock,
  removeBlock,
  updateBlockContent,
} from "./draft";
import type { SaveState } from "./draftSaver";
import classes from "./SiteEditor.module.css";
import { useDraftEditor } from "./useDraftEditor";

const STATUS: Record<SaveState["kind"], string> = {
  saved: "Saved",
  unsaved: "Saving…",
  saving: "Saving…",
  error: "Not saved",
  conflict: "Not saved",
};

export function SiteEditor({ tenantId, site }: { tenantId: string; site: Site }) {
  // The editor starts with this copy of the site. Later changes of `site` do not
  // change it. "Load the latest version" gives a new copy and a new key.
  const [start, setStart] = useState({ site, key: 0 });
  return (
    <DraftEditor
      key={start.key}
      tenantId={tenantId}
      site={start.site}
      onReload={(latest) => setStart((old) => ({ site: latest, key: old.key + 1 }))}
    />
  );
}

type DraftEditorProps = {
  tenantId: string;
  site: Site;
  onReload: (site: Site) => void;
};

function DraftEditor(props: DraftEditorProps) {
  const [document] = useState(() => parseDocument(props.site.draft));
  if (!document) {
    return <AppAlert kind="error" title="This website cannot be edited here" />;
  }
  return <HomePageEditor {...props} initialDocument={document} />;
}

function HomePageEditor({
  tenantId,
  site,
  initialDocument,
  onReload,
}: DraftEditorProps & { initialDocument: SiteDocument }) {
  const editor = useDraftEditor(tenantId, site, initialDocument);
  const { document, edit, saveState, publish } = editor;
  const reload = useMutation({
    networkMode: "always",
    mutationFn: editor.reload,
    onSuccess: (latest) => latest && onReload(latest),
  });
  const [newBlockId, setNewBlockId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const blocks = homePage(document)?.blocks ?? [];
  const conflict = saveState.kind === "conflict";
  const canPublish = hasUnpublishedChanges(editor.versions) || saveState.kind !== "saved";
  // The message stays until the next edit.
  const published = publish.data === document;

  const addBlock = () => {
    const id = crypto.randomUUID();
    setNewBlockId(id);
    edit((current) => addTextBlock(current, id));
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (over) edit((current) => moveBlock(current, String(active.id), String(over.id)));
  };

  return (
    <Stack>
      <Title order={3}>Home page</Title>

      <Fieldset variant="unstyled" miw={0} disabled={conflict}>
        <Stack>
          {blocks.length === 0 && (
            <Text c="dimmed">
              Your home page shows only your names. Add text to tell guests more.
            </Text>
          )}
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext
              items={blocks.map((block) => block.id)}
              strategy={verticalListSortingStrategy}
            >
              {blocks.map((block, index) => (
                <BlockCard
                  key={block.id}
                  block={block}
                  position={index + 1}
                  autoFocus={block.id === newBlockId}
                  disabled={conflict}
                  onChange={(changes) =>
                    edit((current) => updateBlockContent(current, block.id, changes))
                  }
                  onRemove={() => edit((current) => removeBlock(current, block.id))}
                />
              ))}
            </SortableContext>
          </DndContext>
          <Group>
            <Button
              variant="default"
              leftSection={<PlusIcon size={16} aria-hidden="true" />}
              onClick={addBlock}
            >
              Add text
            </Button>
          </Group>
        </Stack>
      </Fieldset>

      <Stack gap="xs" className={classes.bar}>
        {saveState.kind === "error" && (
          <AppAlert kind="error" title="Could not save the changes">
            <Stack gap="xs" align="flex-start">
              {errorMessage(saveState.error)}
              <Button size="xs" variant="default" onClick={editor.retry}>
                Try again
              </Button>
            </Stack>
          </AppAlert>
        )}
        {conflict && (
          <AppAlert kind="error" title="Someone else changed the website">
            <Stack gap="xs" align="flex-start">
              Load the latest version to continue. You lose your changes that are not saved.
              <Button
                size="xs"
                variant="default"
                loading={reload.isPending}
                onClick={() => reload.mutate()}
              >
                Load the latest version
              </Button>
            </Stack>
          </AppAlert>
        )}
        {reload.isError && (
          <AppAlert kind="error" title="Could not load the latest version">
            {errorMessage(reload.error)}
          </AppAlert>
        )}
        {publish.isError && (
          <AppAlert kind="error" title="Could not publish the website">
            {errorMessage(publish.error)}
          </AppAlert>
        )}
        {published && (
          <Text role="status" size="sm">
            Published. Guests can see the changes in 30 seconds or less.
          </Text>
        )}
        <Group gap="sm">
          <Button
            disabled={conflict || !canPublish}
            loading={publish.isPending}
            onClick={() => publish.mutate()}
          >
            Publish
          </Button>
          <Text role="status" size="sm" c="dimmed">
            {STATUS[saveState.kind]}
          </Text>
          {canPublish && (
            <Text size="sm" c="dimmed">
              Guests do not see your latest changes yet.
            </Text>
          )}
        </Group>
      </Stack>
    </Stack>
  );
}
