// The routes of the guest sites.
// WARNING: A site can hold its password. A response shows only the name and the published
// pages from `sitePages` of an open site. Never send the password or the gate page.
import { createHash } from "node:crypto";
import { findPage, isPageSlug } from "@dearest/blocks";
import { type Context, Hono } from "hono";
import type { Assets } from "./assets";
import { GuestPage, MessagePage, renderPage } from "./pages";
import type { PublishedSite, SiteSource } from "./siteSource";

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const isSlug = (text: string) => text.length >= 3 && text.length <= 63 && SLUG.test(text);

// These headers are the same as the headers in `apps/app/nginx.conf`.
const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

// Compare the ETag with each value of `If-None-Match`. This is the weak comparison.
function matches(ifNoneMatch: string | undefined, etag: string) {
  const opaque = (value: string) => value.trim().replace(/^W\//, "");
  return ifNoneMatch?.split(",").some((value) => opaque(value) === opaque(etag)) ?? false;
}

export function createApp(deps: { getSite: SiteSource; assets: Assets; version: string }): Hono {
  const { getSite, assets, version } = deps;
  const { cssHref } = assets;
  const app = new Hono({ strict: false });

  app.use(async (c, next) => {
    await next();
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) c.header(name, value);
  });

  async function notFoundPage(c: Context) {
    const page = (
      <MessagePage
        title="Page not found"
        message="Check the link in your invitation."
        cssHref={cssHref}
      />
    );
    return c.html(await renderPage(page), 404, { "Cache-Control": "no-cache" });
  }

  async function unavailablePage(c: Context) {
    const page = (
      <MessagePage
        title="We cannot show this page now"
        message="Wait a minute and try again."
        cssHref={cssHref}
      />
    );
    return c.html(await renderPage(page), 503, {
      "Cache-Control": "no-store",
      "Retry-After": "30",
    });
  }

  // The ETag changes if the page can change. A NUL separates the parts.
  function etagOf(site: PublishedSite) {
    const parts = [version, cssHref, site.publishedAt, site.name].join("\0");
    return `W/"${createHash("sha256").update(parts).digest("base64url")}"`;
  }

  app.get("/to/_health", (c) => c.text("ok"));

  app.get("/to/_assets/:file", async (c) => {
    const asset = assets.files.get(c.req.param("file"));
    if (!asset) return notFoundPage(c);
    // The file name has a hash, so the content of a file name does not change.
    return c.body(asset.body, 200, {
      "Content-Type": asset.contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
    });
  });

  // Home has no page slug in its link.
  async function sitePage(c: Context) {
    const slug = c.req.param("slug") ?? "";
    const pageSlug = c.req.param("page") ?? "";
    const isValid = (site: string, page: string) =>
      isSlug(site) && (page === "" || isPageSlug(page));
    if (!isValid(slug, pageSlug)) {
      const lower = slug.toLowerCase();
      const lowerPage = pageSlug.toLowerCase();
      if (!isValid(lower, lowerPage)) return notFoundPage(c);
      return c.redirect(lowerPage ? `/to/${lower}/${lowerPage}` : `/to/${lower}`, 301);
    }

    const result = await getSite(slug);
    if (result.kind === "unavailable") return unavailablePage(c);
    // A locked site looks the same as a missing site.
    if (result.kind === "missing" || result.site.securityLevel !== "open") return notFoundPage(c);

    // Look for the page before the ETag check, so a removed page does not give 304.
    // Home with no document still shows the names.
    const { document } = result.site;
    const page = document ? findPage(document, pageSlug) : undefined;
    if (pageSlug && !page) return notFoundPage(c);

    const headers = { "Cache-Control": "no-cache", ETag: etagOf(result.site) };
    if (matches(c.req.header("If-None-Match"), headers.ETag)) return c.body(null, 304, headers);
    const html = <GuestPage site={result.site} siteSlug={slug} page={page} cssHref={cssHref} />;
    return c.html(await renderPage(html), 200, headers);
  }

  app.get("/to/:slug", sitePage);
  app.get("/to/:slug/:page", sitePage);

  app.notFound(notFoundPage);

  return app;
}
