// How the guest site knows the party of a guest, and the forms of the RSVP page.
// WARNING: Do not write a name, a token or a party ID to a log or to an address.
import { RsvpPart, rsvpPage, type RsvpView, type SitePageData } from "@dearest/blocks";
import type { Context, Hono, MiddlewareHandler } from "hono";
import { bodyLimit } from "hono/body-limit";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type { GuestApi } from "./guestApi";
import { cookieOptions, hrefOf, MAX_FORM_BYTES, PRIVATE_HEADERS } from "./http";
import { GuestPage, renderPage } from "./pages";
import { isPartyId, isToken, PARTY_COOKIE, readParty, writeParty } from "./partyCookie";
import type { PublishedSite } from "./siteSource";

// The parts of `createApp` that these routes use.
export type RsvpDeps = {
  guests: GuestApi;
  cssHref: string;
  isSlug: (text: string) => boolean;
  findSite: (c: Context, slug: string) => Promise<PublishedSite | Response>;
  // `true` if the visitor can see the site. A `Response` if the API does not answer.
  canOpen: (c: Context, site: PublishedSite, slug: string) => Promise<boolean | Response>;
  gatePage: (
    c: Context,
    site: PublishedSite,
    siteSlug: string,
    pageSlug: string,
  ) => Promise<Response>;
  notFoundPage: (c: Context, headers?: Record<string, string>) => Promise<Response>;
  unavailablePage: (c: Context, headers?: Record<string, string>) => Promise<Response>;
};

const removeParty = (c: Context, slug: string) =>
  deleteCookie(c, PARTY_COOKIE, { path: `/to/${slug}`, secure: true });

// An invite link. Keep the party in a cookie, and remove the token from the address.
export async function openInvite(
  c: Context,
  deps: RsvpDeps,
  site: PublishedSite,
  slug: string,
  pageSlug: string,
  token: string,
): Promise<Response> {
  let target = pageSlug;
  // A text that is not a token matches no party.
  if (isToken(token)) {
    const party = await deps.guests.partyByToken(slug, token);
    if (party.kind === "unavailable") return deps.unavailablePage(c);
    if (party.kind === "ok") {
      setCookie(c, PARTY_COOKIE, writeParty({ way: "link", token }), cookieOptions(slug));
      if (!target && site.document) target = rsvpPage(site.document)?.slug ?? "";
    }
  }
  c.header("Cache-Control", "no-store");
  return c.redirect(hrefOf(slug, target), 303);
}

// The RSVP page with one view of the form.
async function render(
  c: Context,
  deps: RsvpDeps,
  site: PublishedSite,
  slug: string,
  page: SitePageData,
  view: RsvpView,
) {
  const actions = {
    find: `/to/${slug}/_find`,
    pick: `/to/${slug}/_pick`,
    forget: `/to/${slug}/_forget`,
    save: `/to/${slug}/_rsvp`,
  };
  const html = (
    <GuestPage
      site={site}
      siteSlug={slug}
      page={page}
      cssHref={deps.cssHref}
      after={<RsvpPart view={view} actions={actions} />}
    />
  );
  return c.html(await renderPage(html), 200, PRIVATE_HEADERS);
}

// The RSVP page for the party of the cookie.
export async function rsvpResponse(
  c: Context,
  deps: RsvpDeps,
  site: PublishedSite,
  slug: string,
  page: SitePageData,
): Promise<Response> {
  const show = (view: RsvpView) => render(c, deps, site, slug, page, view);
  const known = readParty(getCookie(c, PARTY_COOKIE));
  if (!known) return show({ kind: "find" });

  const forget = () => {
    removeParty(c, slug);
    return show({ kind: "find" });
  };
  let partyId: string;
  if (known.way === "link") {
    const party = await deps.guests.partyByToken(slug, known.token);
    if (party.kind === "unavailable") return deps.unavailablePage(c, PRIVATE_HEADERS);
    if (party.kind === "missing") return forget();
    partyId = party.value.id;
  } else {
    partyId = known.partyId;
  }
  const rsvp = await deps.guests.readRsvp(slug, partyId);
  if (rsvp.kind === "unavailable") return deps.unavailablePage(c, PRIVATE_HEADERS);
  if (rsvp.kind === "missing") return forget();
  return show({ kind: "form", rsvp: rsvp.value });
}

type Action = (
  c: Context,
  site: PublishedSite,
  slug: string,
  page: SitePageData,
  form: Record<string, unknown>,
) => Promise<Response>;

// Each answer to a form is private, for example a `404`, a `413` or a `503`.
const privateAnswer: MiddlewareHandler = async (c, next) => {
  await next();
  for (const [name, value] of Object.entries(PRIVATE_HEADERS)) c.header(name, value);
};

export function addRsvpRoutes(app: Hono, deps: RsvpDeps) {
  const { guests } = deps;

  function post(path: string, action: Action) {
    const address = `/to/:slug/${path}`;
    // A guest can load the address of a form again.
    app.get(address, async (c) => {
      const slug = c.req.param("slug") ?? "";
      return deps.isSlug(slug) ? c.redirect(`/to/${slug}`) : deps.notFoundPage(c);
    });
    app.post(address, privateAnswer, bodyLimit({ maxSize: MAX_FORM_BYTES }), async (c) => {
      const slug = c.req.param("slug") ?? "";
      if (!deps.isSlug(slug)) return deps.notFoundPage(c);
      const site = await deps.findSite(c, slug);
      if (site instanceof Response) return site;
      // WARNING: Check the access first. The gate form must not get the address of a page.
      const open = await deps.canOpen(c, site, slug);
      if (open instanceof Response) return open;
      if (!open) return deps.gatePage(c, site, slug, "");
      const page = site.document ? rsvpPage(site.document) : undefined;
      if (!page) return deps.notFoundPage(c, PRIVATE_HEADERS);
      // `parseBody` throws for a body that does not agree with its type.
      const form: Record<string, unknown> = await c.req.parseBody().catch(() => ({}));
      return action(c, site, slug, page, form);
    });
  }

  // The redirect after a form that changes the cookie.
  function toRsvpPage(c: Context, slug: string, page: SitePageData) {
    return c.redirect(hrefOf(slug, page.slug), 303);
  }

  function keepName(c: Context, slug: string, page: SitePageData, partyId: string) {
    setCookie(c, PARTY_COOKIE, writeParty({ way: "name", partyId }), cookieOptions(slug));
    return toRsvpPage(c, slug, page);
  }

  post("_find", async (c, site, slug, page, form) => {
    const name = typeof form.name === "string" ? form.name : "";
    const found = await guests.partiesByName(slug, name);
    if (found.kind === "unavailable") return deps.unavailablePage(c);
    if (found.kind === "missing") return deps.notFoundPage(c, PRIVATE_HEADERS);
    const [first, ...more] = found.value;
    if (!first) return render(c, deps, site, slug, page, { kind: "find", name, notFound: true });
    if (more.length === 0) return keepName(c, slug, page, first.id);
    return render(c, deps, site, slug, page, { kind: "pick", parties: found.value });
  });

  post("_pick", async (c, site, slug, page, form) => {
    const { party } = form;
    if (typeof party === "string" && isPartyId(party)) {
      // The read makes sure that the party is a party of this wedding.
      const rsvp = await guests.readRsvp(slug, party);
      if (rsvp.kind === "ok") return keepName(c, slug, page, party);
      if (rsvp.kind === "unavailable") return deps.unavailablePage(c);
    }
    return render(c, deps, site, slug, page, { kind: "find" });
  });

  post("_forget", async (c, _site, slug, page) => {
    removeParty(c, slug);
    return toRsvpPage(c, slug, page);
  });
}
