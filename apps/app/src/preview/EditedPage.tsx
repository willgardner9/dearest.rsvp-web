import { GatePage, SitePage } from "@dearest/blocks";
import type { PageEdit } from "../site/draft";
import { EditableBlocks } from "./EditableBlocks";
import { exampleForm } from "./exampleForm";
import { previewPage, type PreviewContent } from "./message";
import { PageTitleInput } from "./PageTitleInput";

// The guest page, with the edit parts in place of the title and the blocks.
export function EditedPage({
  content,
  onEdit,
}: {
  content: PreviewContent;
  onEdit: (edit: PageEdit) => void;
}) {
  const { name, document } = content;
  const page = previewPage(content);
  const blocks = page && <EditableBlocks page={page} onEdit={onEdit} />;
  if (page?.kind === "gate") {
    return <GatePage name={name} document={document} action="" pageSlug="" editing={{ blocks }} />;
  }
  const title = page && (
    <PageTitleInput
      title={page.title}
      onChange={(value) => onEdit({ kind: "title", pageId: page.id, title: value })}
    />
  );
  return (
    <SitePage
      name={name}
      document={document}
      page={page}
      hrefOf={(item) => `#${item.id}`}
      editing={{ title, blocks }}
      after={exampleForm(document, page)}
    />
  );
}
