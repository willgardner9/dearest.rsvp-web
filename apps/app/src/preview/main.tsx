// The page in the iframe of the editor. It shows the draft of a site.
// WARNING: Do not import Mantine, the router or the API layer. The preview must
// look the same as the guest page.
import { findPage, SitePage } from "@dearest/blocks";
import "@dearest/blocks/base.css";
import ReactDOM from "react-dom/client";
import { readPreviewMessage } from "./message";

const root = ReactDOM.createRoot(document.getElementById("root") as HTMLElement);

window.addEventListener("message", (event) => {
  // WARNING: Accept a message only from the builder, which is the parent window.
  if (event.origin !== window.location.origin || event.source !== window.parent) return;
  const content = readPreviewMessage(event.data);
  if (!content) return;
  const { name, document: draft } = content;
  root.render(
    <SitePage
      name={name}
      document={draft}
      page={findPage(draft, "")}
      hrefOf={(page) => `#${page.id}`}
    />,
  );
});
