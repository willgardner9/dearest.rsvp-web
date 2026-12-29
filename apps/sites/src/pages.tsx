// The HTML pages. A page has no JavaScript.
import {
  GatePage,
  readTheme,
  type SiteDocument,
  SitePage,
  type SitePageData,
} from "@dearest/blocks";
import { PRELOAD_FONTS } from "@dearest/blocks/fontFiles";
import type { ReactElement, ReactNode } from "react";
import { renderToReadableStream } from "react-dom/server";
import type { PublishedSite } from "./siteSource";
import { formatWeddingDate } from "./weddingDate";

function Page({
  title,
  cssHref,
  fonts = [],
  background,
  description,
  children,
}: {
  title: string;
  cssHref: string;
  // The font files that the browser gets before it reads the CSS.
  fonts?: string[];
  // WARNING: The value goes into CSS. Give only a colour of `readTheme`.
  background?: string;
  // The text of a link preview below the title. With `null`, the preview has only the title.
  // Without this prop, the page has no preview tags.
  description?: string | null;
  children: ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{title}</title>
        {description !== undefined && (
          <>
            <meta property="og:type" content="website" />
            <meta property="og:title" content={title} />
            {description && <meta property="og:description" content={description} />}
          </>
        )}
        {fonts.map((href) => (
          // A font request has no cookies. Without `crossOrigin`, the browser gets the file twice.
          <link
            key={href}
            rel="preload"
            as="font"
            type="font/woff2"
            href={href}
            crossOrigin="anonymous"
          />
        ))}
        <link rel="stylesheet" href={cssHref} />
      </head>
      {/* A scroll past the end of the page shows the body, for example on a phone. */}
      <body style={background ? { background } : undefined}>{children}</body>
    </html>
  );
}

const descriptionOf = ({ weddingDate }: PublishedSite) =>
  weddingDate ? formatWeddingDate(weddingDate) : null;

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
  const document = site.document ?? NO_PAGES;
  const theme = readTheme(document);
  return (
    <Page
      title={page?.slug ? `${page.title} – ${site.name}` : site.name}
      cssHref={cssHref}
      fonts={PRELOAD_FONTS[theme.fonts]}
      background={theme.background}
      description={descriptionOf(site)}
    >
      <SitePage name={site.name} document={document} page={page} hrefOf={hrefOf} />
    </Page>
  );
}

// The gate page of a site with a password.
export function GuestGatePage({
  site,
  siteSlug,
  pageSlug,
  failed,
  cssHref,
}: {
  site: PublishedSite;
  siteSlug: string;
  pageSlug: string;
  failed: boolean;
  cssHref: string;
}) {
  const document = site.document ?? NO_PAGES;
  const theme = readTheme(document);
  return (
    <Page
      title={site.name}
      cssHref={cssHref}
      fonts={PRELOAD_FONTS[theme.fonts]}
      background={theme.background}
      description={descriptionOf(site)}
    >
      <GatePage
        name={site.name}
        document={document}
        action={`/to/${siteSlug}/_unlock`}
        pageSlug={pageSlug}
        failed={failed}
      />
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
