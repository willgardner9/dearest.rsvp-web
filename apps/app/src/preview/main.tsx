// The page in the iframe of the editor. It shows the draft of a site.
// WARNING: Do not import Mantine, the router or the API layer. The preview must
// look the same as the guest page.
import { GatePage, readTheme, SitePage } from "@dearest/blocks";
import "@dearest/blocks/base.css";
import "@dearest/blocks/fonts.css";
import ReactDOM from "react-dom/client";
import { previewPage, readPreviewMessage, selectMessage } from "./message";

const root = ReactDOM.createRoot(document.getElementById("root") as HTMLElement);
let shownId: string | undefined;

window.addEventListener("message", (event) => {
  // WARNING: Accept a message only from the builder, which is the parent window.
  if (event.origin !== window.location.origin || event.source !== window.parent) return;
  const content = readPreviewMessage(event.data);
  if (!content) return;
  const { name, document: draft } = content;
  const page = previewPage(content);
  // A new page starts at the top. An edit of the same page must not move it.
  if (page?.id !== shownId) window.scrollTo(0, 0);
  shownId = page?.id;
  // The guest page gives its body the same background.
  document.body.style.background = readTheme(draft).background;
  // The key makes a new page element, so the phone menu closes.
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
      />
    ),
  );
});

// The password form of the gate page does nothing in the preview.
document.addEventListener("submit", (event) => event.preventDefault());

// Only a page link starts with "#", because rich text does not accept such a link.
// A page link selects the page in the builder. Other links open a new tab.
document.addEventListener("click", (event) => {
  const href = (event.target as Element).closest("a")?.getAttribute("href");
  if (!href?.startsWith("#")) return;
  event.preventDefault();
  window.parent.postMessage(selectMessage(href.slice(1)), window.location.origin);
});
