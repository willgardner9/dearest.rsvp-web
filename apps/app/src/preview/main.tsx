// The page in the iframe of the editor. It shows the draft of a site.
// WARNING: Do not import Mantine, the router or the API layer. The preview must
// look the same as the guest page.
import { GatePage, readTheme, SitePage } from "@dearest/blocks";
import "@dearest/blocks/base.css";
import ReactDOM from "react-dom/client";
import { applyPageEdit, type PageEdit } from "../site/draft";
import { EditedPage } from "./EditedPage";
import { exampleForm } from "./exampleForm";
import {
  editMessage,
  hasAllEdits,
  previewPage,
  readPreviewMessage,
  selectMessage,
  type PreviewContent,
} from "./message";

const root = ReactDOM.createRoot(document.getElementById("root") as HTMLElement);
let shownId: string | undefined;
let shownMode: PreviewContent["mode"] | undefined;
// The content on the screen, and the number of edits that this frame sent.
let shown: PreviewContent | undefined;
let sent = 0;

function render(content: PreviewContent) {
  const { name, document: draft } = content;
  const page = previewPage(content);
  // WARNING: Stop a drag before the block list goes away. The keyboard sensor of dnd-kit
  // keeps its listeners, but it stops a drag when the window changes its size.
  const changes = page?.id !== shownId || content.mode !== shownMode;
  if (changes && document.body.hasAttribute("data-dragging")) {
    window.dispatchEvent(new Event("resize"));
    document.body.removeAttribute("data-dragging");
  }
  shownMode = content.mode;
  // A new page starts at the top. An edit of the same page must not move it.
  if (page?.id !== shownId) window.scrollTo(0, 0);
  shownId = page?.id;
  // The guest page gives its body the same background.
  document.body.style.background = readTheme(draft).background;
  // The key makes a new page element, so the phone menu closes and the editors of the
  // old page go away.
  if (content.mode === "edit") {
    root.render(<EditedPage key={page?.id} content={content} onEdit={edit} />);
    return;
  }
  root.render(
    page?.kind === "gate" ? (
      <GatePage key={page.id} name={name} document={draft} action="" pageSlug="" />
    ) : (
      <SitePage
        key={page?.id}
        name={name}
        document={draft}
        page={page}
        hrefOf={(item) => `#${item.id}`}
        after={exampleForm(draft, page)}
      />
    ),
  );
}

// The frame applies each edit at once. The builder applies the same edit and saves it.
function edit(change: PageEdit) {
  if (!shown) return;
  shown = { ...shown, document: applyPageEdit(shown.document, change) };
  sent += 1;
  window.parent.postMessage(editMessage(change), window.location.origin);
  render(shown);
}

window.addEventListener("message", (event) => {
  // WARNING: Accept a message only from the builder, which is the parent window.
  if (event.origin !== window.location.origin || event.source !== window.parent) return;
  const content = readPreviewMessage(event.data);
  // A document without the newest edits would replace newer text.
  if (!content || !hasAllEdits(content, sent)) return;
  shown = content;
  render(content);
});

// The password form of the gate page does nothing in the preview.
document.addEventListener("submit", (event) => event.preventDefault());

// Only a page link starts with "#", because rich text does not accept such a link.
// A page link selects the page in the builder. Other links open a new tab.
document.addEventListener("click", (event) => {
  const link = (event.target as Element).closest("a");
  // A click on a link in the text puts the cursor there. It does not open the link.
  if (link?.closest("[contenteditable=true]")) event.preventDefault();
  const href = link?.getAttribute("href");
  if (!href?.startsWith("#")) return;
  event.preventDefault();
  window.parent.postMessage(selectMessage(href.slice(1)), window.location.origin);
});
