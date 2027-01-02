import type { ReactNode } from "react";
import { sitePages, type SiteDocument, type SitePageData } from "./document";
import { parseBlock, renderBlock } from "./registry";
import styles from "./SitePage.module.css";
import { readTheme, themeStyle } from "./theme";

// One full page, without `<html>` or `<head>`, so a preview can use it too.
// A site with two pages or more has a header with the navigation.
export function SitePage({
  name,
  document,
  page,
  hrefOf,
  editing,
  after,
}: {
  name: string;
  document: SiteDocument;
  page: SitePageData | undefined;
  hrefOf: (page: SitePageData) => string;
  /** The parts that the builder puts in place of the page title and the blocks. */
  editing?: { title: ReactNode; blocks: ReactNode };
  /** A part below the blocks, for example the RSVP form. */
  after?: ReactNode;
}) {
  const blocks = (page?.blocks ?? []).flatMap((block) => parseBlock(block) ?? []);
  const content = editing ? editing.blocks : blocks.map(renderBlock);
  const pages = sitePages(document);
  const style = themeStyle(readTheme(document));
  // The page does not show the names. A screen reader gets them as the heading.
  const title = <h1 className={styles.hidden}>{name}</h1>;
  if (pages.length < 2 || !page) {
    return (
      <div className={styles.site} style={style}>
        <main>
          {title}
          {content}
          {after}
        </main>
      </div>
    );
  }

  const isHome = page.slug === "";
  const links = pages.map((item) => (
    <li key={item.slug}>
      <a href={hrefOf(item)} aria-current={item.slug === page.slug ? "page" : undefined}>
        {item.title}
      </a>
    </li>
  ));
  return (
    <div className={styles.site} style={style}>
      <header>
        {/* CSS shows only one of the two lists, so a screen reader gets one list. */}
        <nav aria-label="Pages">
          <details className={styles.menu}>
            <summary>Menu</summary>
            <ul>{links}</ul>
          </details>
          <ul className={styles.links}>{links}</ul>
        </nav>
      </header>
      <main>
        {isHome ? (
          title
        ) : (
          <h1 className={styles.pageTitle}>{editing ? editing.title : page.title}</h1>
        )}
        {content}
        {after}
      </main>
    </div>
  );
}
