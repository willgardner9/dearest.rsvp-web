import { gatePage, parseDocument, readTheme, sitePages, type SiteDocument } from "@dearest/blocks";
import {
  Button,
  Fieldset,
  Group,
  Indicator,
  SegmentedControl,
  Stack,
  Tabs,
  Text,
  Title,
  VisuallyHidden,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { PlusIcon, TrashIcon } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { errorMessage } from "../api/errors";
import type { Site } from "../api/generated";
import { AppAlert } from "../components/AppAlert";
import { previewPage } from "../preview/message";
import { BlockCard } from "./BlockCard";
import {
  addTextBlock,
  hasUnpublishedChanges,
  moveBlock,
  removeBlock,
  updateBlockContent,
} from "./draft";
import type { SaveState } from "./draftSaver";
import { addPage, movePage, pageSlugError, removePage, renamePage, setPageSlug } from "./pages";
import { PageSettings } from "./PageSettings";
import { PageList } from "./PageList";
import classes from "./SiteEditor.module.css";
import { SitePreview } from "./SitePreview";
import { SortableList } from "./SortableList";
import { changeTheme, resetColors } from "./theme";
import { ThemeSettings } from "./ThemeSettings";
import { useDraftEditor } from "./useDraftEditor";

const STATUS: Record<SaveState["kind"], string> = {
  saved: "Saved",
  unsaved: "Saving…",
  saving: "Saving…",
  error: "Not saved",
  conflict: "Not saved",
};

export type WebsiteTab = "pages" | "theme" | "settings";

type SiteEditorProps = {
  tenantId: string;
  site: Site;
  weddingName: string;
  tab: WebsiteTab;
  /** The content of the "Settings" tab. */
  settings: ReactNode;
};

const TAB_LIST = (
  <Tabs.List grow>
    <Tabs.Tab value="pages">Pages</Tabs.Tab>
    <Tabs.Tab value="theme">Theme</Tabs.Tab>
    <Tabs.Tab value="settings">Settings</Tabs.Tab>
  </Tabs.List>
);

// WARNING: The editor uses `Tabs.Panel`, so it must be in the `Tabs` of the page.
export function SiteEditor({ tenantId, site, weddingName, tab, settings }: SiteEditorProps) {
  // The editor starts with this copy of the site. Later changes of `site` do not
  // change it. "Load the latest version" gives a new copy and a new key.
  const [start, setStart] = useState({ site, key: 0 });
  // `null` selects Home. The selected page stays after "Load the latest version".
  const [selectedId, setSelectedId] = useState<string | null>(null);
  return (
    <DraftEditor
      key={start.key}
      tenantId={tenantId}
      site={start.site}
      siteSlug={site.slug}
      securityLevel={site.security_level}
      weddingName={weddingName}
      tab={tab}
      settings={settings}
      selectedId={selectedId}
      setSelectedId={setSelectedId}
      onReload={(latest) => setStart((old) => ({ site: latest, key: old.key + 1 }))}
    />
  );
}

type DraftEditorProps = {
  tenantId: string;
  site: Site;
  /** The website link now. `site` can have an old one. */
  siteSlug: string;
  /** The security level now. `site` can have an old one. */
  securityLevel: Site["security_level"];
  weddingName: string;
  tab: WebsiteTab;
  settings: ReactNode;
  selectedId: string | null;
  setSelectedId: (id: string | null) => void;
  onReload: (site: Site) => void;
};

function DraftEditor(props: DraftEditorProps) {
  const [document] = useState(() => parseDocument(props.site.draft));
  if (!document) {
    const alert = <AppAlert kind="error" title="This website cannot be edited here" />;
    return (
      <Stack>
        {TAB_LIST}
        <Tabs.Panel value="settings">{props.settings}</Tabs.Panel>
        <Tabs.Panel value="pages">{alert}</Tabs.Panel>
        <Tabs.Panel value="theme">{alert}</Tabs.Panel>
      </Stack>
    );
  }
  return <PagesEditor {...props} initialDocument={document} />;
}

function PagesEditor({
  tenantId,
  site,
  siteSlug,
  securityLevel,
  weddingName,
  tab,
  settings,
  initialDocument,
  selectedId,
  setSelectedId,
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
  // The page link warning compares with this document. A good publish changes it.
  const [linkBase, setLinkBase] = useState(initialDocument);
  // A narrow screen shows one part at a time. A wide screen shows the two parts.
  const [view, setView] = useState("edit");
  // The preview must not get the pointer during a drag.
  const [dragging, setDragging] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  // The editor and the preview use the same rule to find the page.
  const page = previewPage({ name: weddingName, document, pageId: selectedId ?? "" });
  const pageId = page?.id ?? "";
  const blocks = page?.blocks ?? [];
  // Home has no link of its own, and the couple cannot rename or remove it.
  const isHome = !page?.slug;
  // The couple cannot rename or remove the gate page.
  const isGate = page?.kind === "gate";
  const conflict = saveState.kind === "conflict";
  const canPublish = hasUnpublishedChanges(editor.versions) || saveState.kind !== "saved";

  // WARNING: Call this before the page changes, while the block list is still there.
  // The keyboard sensor of dnd-kit keeps its listeners on the document after its list
  // goes away. Then the next Space or Enter moves a block of the old page. The sensor
  // has no function to stop a drag, but it stops one when the window changes its size.
  const cancelDrag = () => {
    if (dragging) window.dispatchEvent(new Event("resize"));
  };
  // A change of tab hides the lists, so a drag must not continue after it. A click on
  // a tab does not stop a drag that started from the keyboard.
  useEffect(cancelDrag, [tab]);

  const selectPage = (id: string) => {
    cancelDrag();
    setSelectedId(id);
    // No text field of the new page gets the focus.
    setNewBlockId(null);
  };

  const addBlock = () => {
    const id = crypto.randomUUID();
    setNewBlockId(id);
    edit((current) => addTextBlock(current, pageId, id));
  };

  const addNewPage = (title: string) => {
    const id = crypto.randomUUID();
    edit((current) => addPage(current, id, title));
    selectPage(id);
  };

  const removeCurrentPage = () => {
    if (blocks.length > 0 && !window.confirm(`Remove the page "${page?.title}" and its text?`)) {
      return;
    }
    cancelDrag();
    // "Remove page" goes away. Show Home first, then move the focus to its title.
    flushSync(() => {
      edit((current) => removePage(current, pageId));
      // `null` selects Home.
      setSelectedId(null);
      setNewBlockId(null);
    });
    titleRef.current?.focus();
  };

  return (
    <Stack>
      {tab !== "settings" && (
        <SegmentedControl
          hiddenFrom="lg"
          aria-label="Editor view"
          data={[
            { value: "edit", label: "Edit" },
            { value: "preview", label: "Preview" },
          ]}
          value={view}
          onChange={setView}
        />
      )}
      {/* The "Settings" tab hides the editor, but the editor stays mounted. */}
      <div className={classes.layout} data-view={view} data-dragging={dragging || undefined}>
        <div className={classes.editor}>
          <Stack className={classes.blocks}>
            {TAB_LIST}
            <Tabs.Panel value="pages">
              <Stack>
                <PageList
                  pages={sitePages(document)}
                  gate={gatePage(document)}
                  selectedId={page?.id}
                  disabled={conflict}
                  onSelect={selectPage}
                  onAdd={addNewPage}
                  onMove={(id, overId) => edit((current) => movePage(current, id, overId))}
                  onDragging={setDragging}
                />
                {/* The title gets the focus only from the code, so it has no outline. */}
                <Title
                  order={3}
                  ref={titleRef}
                  tabIndex={-1}
                  style={{ overflowWrap: "anywhere", outline: "none" }}
                >
                  {isGate ? "Password page" : page?.title}
                </Title>
                {isGate && (
                  <Stack gap={4}>
                    <Text size="sm">Everyone with the link can see this page.</Text>
                    {securityLevel !== "password" && (
                      <Text size="sm">Guests see it only when the website has a password.</Text>
                    )}
                  </Stack>
                )}

                <Fieldset variant="unstyled" miw={0} disabled={conflict}>
                  <Stack>
                    {page && !isHome && !isGate && (
                      <PageSettings
                        key={page.id}
                        page={page}
                        siteSlug={siteSlug}
                        savedSlug={sitePages(linkBase).find(({ id }) => id === pageId)?.slug}
                        slugError={(slug) => pageSlugError(document, pageId, slug)}
                        onRename={(title) => edit((current) => renamePage(current, pageId, title))}
                        onSlugChange={(slug) =>
                          edit((current) => setPageSlug(current, pageId, slug))
                        }
                      />
                    )}
                    {blocks.length === 0 && (
                      <Text c="dimmed">
                        {isGate
                          ? "This page shows only your names and the password form. Add text to tell guests more."
                          : isHome
                            ? "Your home page shows only your names. Add text to tell guests more."
                            : "This page is empty. Add text to tell guests more."}
                      </Text>
                    )}
                    {/*
                     * Each page gets a new list. The key must not be equal to the key of
                     * `PageSettings`, or React keeps the fields of the old page.
                     */}
                    <SortableList
                      key={`blocks-${pageId}`}
                      ids={blocks.map((block) => block.id)}
                      labelOf={(id) =>
                        `text block ${blocks.findIndex((block) => block.id === id) + 1}`
                      }
                      onMove={(id, overId) =>
                        edit((current) => moveBlock(current, pageId, id, overId))
                      }
                      onDragging={setDragging}
                    >
                      {blocks.map((block, index) => (
                        <BlockCard
                          key={block.id}
                          block={block}
                          position={index + 1}
                          autoFocus={block.id === newBlockId}
                          disabled={conflict}
                          onChange={(changes) =>
                            edit((current) =>
                              updateBlockContent(current, pageId, block.id, changes),
                            )
                          }
                          onRemove={() => edit((current) => removeBlock(current, pageId, block.id))}
                        />
                      ))}
                    </SortableList>
                    <Group justify="space-between">
                      <Button
                        variant="default"
                        leftSection={<PlusIcon size={16} aria-hidden="true" />}
                        onClick={addBlock}
                      >
                        Add text
                      </Button>
                      {!isHome && !isGate && (
                        <Button
                          variant="subtle"
                          color="red"
                          leftSection={<TrashIcon size={16} aria-hidden="true" />}
                          onClick={removeCurrentPage}
                        >
                          Remove page
                        </Button>
                      )}
                    </Group>
                  </Stack>
                </Fieldset>
              </Stack>
            </Tabs.Panel>
            <Tabs.Panel value="theme">
              <ThemeSettings
                theme={readTheme(document)}
                disabled={conflict}
                onChange={(changes) => edit((current) => changeTheme(current, changes))}
                onReset={() => edit(resetColors)}
                onDragging={setDragging}
              />
            </Tabs.Panel>
            <Tabs.Panel value="settings">{settings}</Tabs.Panel>
          </Stack>

          {/* The settings have their own save buttons. */}
          <Stack gap="xs" className={classes.bar} display={tab === "settings" ? "none" : undefined}>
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
            <Group gap="sm">
              {/* The dot shows that guests do not see the latest changes. */}
              <Indicator disabled={!canPublish} size={10} offset={3}>
                <Button
                  variant="default"
                  disabled={conflict || !canPublish}
                  loading={publish.isPending}
                  onClick={() =>
                    publish.mutate(undefined, {
                      onSuccess: (sent) => {
                        if (!sent) return;
                        setLinkBase(sent);
                        // The toast goes away after a short time.
                        notifications.show({ message: "Published.", color: "green" });
                      },
                    })
                  }
                >
                  Publish
                  {/* A screen reader cannot see the dot. */}
                  {canPublish && <VisuallyHidden> (unpublished changes)</VisuallyHidden>}
                </Button>
              </Indicator>
              <Text role="status" size="sm" c="dimmed">
                {STATUS[saveState.kind]}
              </Text>
            </Group>
          </Stack>
        </div>
        <div className={classes.preview}>
          <SitePreview
            name={weddingName}
            document={document}
            pageId={pageId}
            onSelectPage={selectPage}
          />
        </div>
      </div>
    </Stack>
  );
}
