// The HTML pages. A page has no JavaScript.
import type { ReactElement, ReactNode } from "react";
import { renderToReadableStream } from "react-dom/server";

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
      <body>
        <main>{children}</main>
      </body>
    </html>
  );
}

export function SitePage({ name, cssHref }: { name: string; cssHref: string }) {
  return (
    <Page title={name} cssHref={cssHref}>
      <h1>{name}</h1>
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
      <h1>{title}</h1>
      <p>{message}</p>
    </Page>
  );
}

export async function renderPage(element: ReactElement): Promise<string> {
  const stream = await renderToReadableStream(element);
  return new Response(stream).text();
}
