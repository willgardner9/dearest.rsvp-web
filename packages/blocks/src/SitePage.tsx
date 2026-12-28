import type { SiteDocument, SitePageData } from "./document";
import { parseBlock, renderBlock } from "./registry";
import styles from "./SitePage.module.css";

// One full page, without `<html>` or `<head>`, so a preview can use it too.
// `document` has no use now. The theme and the navigation need it later.
export function SitePage({
  name,
  page,
}: {
  name: string;
  document: SiteDocument;
  page: SitePageData | undefined;
}) {
  const blocks = (page?.blocks ?? []).flatMap((block) => parseBlock(block) ?? []);
  return (
    <div className={styles.site}>
      <main>
        <h1 className={styles.title}>{name}</h1>
        {blocks.map(renderBlock)}
      </main>
    </div>
  );
}
