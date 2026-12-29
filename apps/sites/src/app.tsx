// The routes of the guest sites.
// WARNING: A site can hold its password. Never put the password in a page or in a log.
// Only the cookie of a visitor who gave the password holds it. A visitor without the password
// gets only the names and the gate page of a site with a password, never a different page.
import { createHash } from "node:crypto";
import { findPage, isPageSlug } from "@dearest/blocks";
import { type Context, Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { getCookie, setCookie } from "hono/cookie";
import type { Assets } from "./assets";
import { GuestGatePage, GuestPage, MessagePage, renderPage } from "./pages";
import { isPassword } from "./password";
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

const GATE_COOKIE = "dearest_gate";
const COOKIE_SECONDS = 90 * 24 * 60 * 60;
const MAX_FORM_BYTES = 16 * 1024;
// The gate page and the pages behind it. No cache keeps them, and no search engine shows them.
const PRIVATE_HEADERS = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" };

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

  async function notFoundPage(
    c: Context,
    headers: Record<string, string> = { "Cache-Control": "no-cache" },
  ) {
    const page = (
      <MessagePage
        title="Page not found"
        message="Check the link in your invitation."
        cssHref={cssHref}
      />
    );
    return c.html(await renderPage(page), 404, headers);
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

  // Give the site, or the response for a site that no visitor can see.
  async function findSite(c: Context, slug: string): Promise<PublishedSite | Response> {
    const result = await getSite(slug);
    if (result.kind === "unavailable") return unavailablePage(c);
    if (result.kind === "missing") return notFoundPage(c);
    // A site with a different level, such as `pin`, looks the same as a missing site.
    const { securityLevel } = result.site;
    if (securityLevel !== "open" && securityLevel !== "password") return notFoundPage(c);
    return result.site;
  }

  async function gatePage(
    c: Context,
    site: PublishedSite,
    siteSlug: string,
    pageSlug: string,
    failed = false,
  ) {
    const html = (
      <GuestGatePage
        site={site}
        siteSlug={siteSlug}
        pageSlug={pageSlug}
        failed={failed}
        cssHref={cssHref}
      />
    );
    return c.html(await renderPage(html), failed ? 403 : 200, PRIVATE_HEADERS);
  }

  const hrefOf = (slug: string, pageSlug: string) =>
    pageSlug ? `/to/${slug}/${pageSlug}` : `/to/${slug}`;

  // The ETag changes if the page can change. A NUL separates the parts.
  function etagOf(site: PublishedSite) {
    const { publishedAt, name, weddingDate } = site;
    const parts = [version, cssHref, publishedAt, name, weddingDate ?? ""].join("\0");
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
      return c.redirect(hrefOf(lower, lowerPage), 301);
    }

    const site = await findSite(c, slug);
    if (site instanceof Response) return site;
    const locked = site.securityLevel === "password";
    // WARNING: Check the password before the code looks for the page or compares the ETag.
    // A visitor without the password must not learn which pages the site has.
    if (locked && !isPassword(site, getCookie(c, GATE_COOKIE))) {
      return gatePage(c, site, slug, pageSlug);
    }

    // Look for the page before the ETag check, so a removed page does not give 304.
    // Home with no document still shows the names.
    const { document } = site;
    const page = document ? findPage(document, pageSlug) : undefined;
    if (pageSlug && !page) return notFoundPage(c, locked ? PRIVATE_HEADERS : undefined);

    const html = <GuestPage site={site} siteSlug={slug} page={page} cssHref={cssHref} />;
    if (locked) return c.html(await renderPage(html), 200, PRIVATE_HEADERS);
    const headers = { "Cache-Control": "no-cache", ETag: etagOf(site) };
    if (matches(c.req.header("If-None-Match"), headers.ETag)) return c.body(null, 304, headers);
    return c.html(await renderPage(html), 200, headers);
  }

  // The gate form. It gives the cookie for the password of the site.
  async function unlock(c: Context) {
    const slug = c.req.param("slug") ?? "";
    if (!isSlug(slug)) return notFoundPage(c);
    const site = await findSite(c, slug);
    if (site instanceof Response) return site;

    // `parseBody` throws for a body that does not agree with its type.
    const form: Record<string, unknown> = await c.req.parseBody().catch(() => ({}));
    const { password, page } = form;
    // WARNING: The redirect goes to this value. Use only a valid page slug.
    const pageSlug = typeof page === "string" && isPageSlug(page) ? page : "";
    if (site.securityLevel === "password") {
      if (typeof password !== "string" || !isPassword(site, password)) {
        return gatePage(c, site, slug, pageSlug, true);
      }
      setCookie(c, GATE_COOKIE, site.password!, {
        path: `/to/${slug}`,
        httpOnly: true,
        secure: true,
        sameSite: "Lax",
        maxAge: COOKIE_SECONDS,
      });
    }
    return c.redirect(hrefOf(slug, pageSlug), 303);
  }

  // A guest can load the address of the form again, for example after a wrong password.
  app.get("/to/:slug/_unlock", async (c) => {
    const slug = c.req.param("slug");
    return isSlug(slug) ? c.redirect(`/to/${slug}`) : notFoundPage(c);
  });
  app.post("/to/:slug/_unlock", bodyLimit({ maxSize: MAX_FORM_BYTES }), unlock);

  app.get("/to/:slug", sitePage);
  app.get("/to/:slug/:page", sitePage);

  app.notFound((c) => notFoundPage(c));

  return app;
}
