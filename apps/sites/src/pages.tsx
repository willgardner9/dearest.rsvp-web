// The HTML pages. A page has no JavaScript.
import { type SiteDocument, SitePage, type SitePageData } from "@dearest/blocks";
import type { ReactElement, ReactNode } from "react";
import { renderToReadableStream } from "react-dom/server";
import type { PublishedSite } from "./siteSource";

function Page({
  title,
  cssHref,
  children,
}: {
  title: string;
  cssHref: string;
  children: ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{title}</title>
        <link rel="stylesheet" href={cssHref} />
      </head>
      <body>{children}</body>
    </html>
  );
}

// A site with a document that is not valid shows only the names.
const NO_PAGES: SiteDocument = { schemaVersion: 1, pages: [] };

export function GuestPage({
  site,
  siteSlug,
  page,
  cssHref,
}: {
  site: PublishedSite;
  siteSlug: string;
  page: SitePageData | undefined;
  cssHref: string;
}) {
  const hrefOf = ({ slug }: SitePageData) => (slug ? `/to/${siteSlug}/${slug}` : `/to/${siteSlug}`);
  return (
    <Page title={page?.slug ? `${page.title} – ${site.name}` : site.name} cssHref={cssHref}>
      <SitePage name={site.name} document={site.document ?? NO_PAGES} page={page} hrefOf={hrefOf} />
    </Page>
  );
}

export function MessagePage({
  title,
  message,
  cssHref,
}: {
  title: string;
  message: string;
  cssHref: string;
}) {
  return (
    <Page title={title} cssHref={cssHref}>
      <main className="message">
        <h1>{title}</h1>
        <p>{message}</p>
      </main>
    </Page>
  );
}

export async function renderPage(element: ReactElement): Promise<string> {
  const stream = await renderToReadableStream(element);
  return new Response(stream).text();
}
