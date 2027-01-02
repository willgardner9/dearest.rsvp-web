import { describe, expect, it, vi } from "vite-plus/test";
import { createApp } from "./app";
import type { Assets } from "./assets";
import type { GuestApi } from "./guestApi";
import type { PublishedSite, SiteResult, SiteSource } from "./siteSource";

const sitePage = (id: string, kind: string, slug: string, title: string, heading: string) => ({
  id,
  kind,
  slug,
  title,
  blocks: [
    {
      id: `${id}-block`,
      type: "text",
      content: {
        body: {
          type: "doc",
          content: [
            { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: heading }] },
          ],
        },
      },
    },
  ],
});

const PASSWORD = "Sun; flower=é🌻";

const site: PublishedSite = {
  name: "Alex & Sam",
  publishedAt: "2026-11-27T10:00:00Z",
  securityLevel: "password",
  password: PASSWORD,
  weddingDate: "2027-06-12",
  document: {
    schemaVersion: 1,
    theme: { background: "#1e2433", accent: "#e0b872" },
    pages: [
      sitePage("gate", "gate", "_gate", "Secret gate", "Welcome, friends"),
      sitePage("home", "home", "", "Start title", "Home block"),
      sitePage("travel", "page", "travel", "Travel title", "Travel block"),
    ],
  },
};

const assets: Assets = { cssHref: "/to/_assets/styles-abc123.css", files: new Map() };

const found = (changes: Partial<PublishedSite> = {}): SiteResult => ({
  kind: "found",
  site: { ...site, ...changes },
});

// No test of this file has an invite link or a party cookie.
const guests = {} as GuestApi;

function setup(result: SiteResult = found()) {
  const getSite = vi.fn<SiteSource>(async () => result);
  const app = createApp({ getSite, guests, assets, version: "build-1" });
  return { app, getSite };
}

const URL_FORM = { "Content-Type": "application/x-www-form-urlencoded" };

function unlock(fields: Record<string, string>, result?: SiteResult) {
  return setup(result).app.request("/to/alex-and-sam/_unlock", {
    method: "POST",
    headers: URL_FORM,
    body: new URLSearchParams(fields).toString(),
  });
}

async function cookieOf() {
  const response = await unlock({ password: PASSWORD });
  return response.headers.get("Set-Cookie")!.split(";")[0]!;
}

const GATE_TEXT = "Welcome, friends";
const ERROR = "That password is not correct. Try again.";

function expectPrivate(response: Response) {
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect(response.headers.get("X-Robots-Tag")).toBe("noindex");
  expect(response.headers.get("ETag")).toBeNull();
}

// The page has the gate text and the form, and nothing from the other pages.
function expectGate(html: string) {
  expect(html).toContain(GATE_TEXT);
  expect(html).toContain('action="/to/alex-and-sam/_unlock"');
  expect(html).toContain("<title>Alex &amp; Sam</title>");
  for (const hidden of [
    "<script",
    "<nav",
    "<a ",
    "Start title",
    "Home block",
    "Travel title",
    "Travel block",
    "Secret gate",
    "flower",
  ]) {
    expect(html).not.toContain(hidden);
  }
}

describe("gate", () => {
  it.each(["/to/alex-and-sam", "/to/alex-and-sam/travel", "/to/alex-and-sam/unknown"])(
    "a_visitor_gets_the_gate_page %s",
    async (path) => {
      const response = await setup().app.request(path);

      expect(response.status).toBe(200);
      expectPrivate(response);
      expectGate(await response.text());
    },
  );

  it("an_unknown_page_looks_the_same_as_a_known_page", async () => {
    const { app } = setup();

    const known = await (await app.request("/to/alex-and-sam/travel")).text();
    const unknown = await (await app.request("/to/alex-and-sam/unknown")).text();

    expect(known).toContain('value="travel"');
    expect(unknown.replace('value="unknown"', 'value="travel"')).toBe(known);
  });

  it.each(["/to/alex-and-sam", "/to/alex-and-sam/travel", "/to/alex-and-sam/unknown"])(
    "a_locked_page_shows_only_the_names_and_the_date %s",
    async (path) => {
      const html = await (await setup().app.request(path)).text();

      expect(html.match(/<meta property="og:title"[^>]*>/g)).toEqual([
        '<meta property="og:title" content="Alex &amp; Sam"/>',
      ]);
      expect(html.match(/<meta property="og:description"[^>]*>/g)).toEqual([
        '<meta property="og:description" content="Saturday 12 June 2027"/>',
      ]);
      expectGate(html);
    },
  );

  it("after_the_unlock_a_page_has_its_title_in_the_preview", async () => {
    const response = await setup().app.request("/to/alex-and-sam/travel", {
      headers: { Cookie: await cookieOf() },
    });

    expect(await response.text()).toContain(
      '<meta property="og:title" content="Travel title – Alex &amp; Sam"/>',
    );
  });

  it("the_gate_page_has_the_background_of_the_theme", async () => {
    const html = await (await setup().app.request("/to/alex-and-sam")).text();

    expect(/<body[^>]*>/.exec(html)?.[0]).toContain("#1e2433");
  });

  // The theme of an old site can name a preset and a font pair.
  it("the_gate_page_preloads_no_font", async () => {
    const document = { ...site.document!, theme: { preset: "evening", fonts: "jost" } };

    const html = await (await setup(found({ document })).app.request("/to/alex-and-sam")).text();

    expectGate(html);
    expect(html).not.toContain('rel="preload"');
  });

  it("if_none_match_does_not_skip_the_gate", async () => {
    const open = found({ securityLevel: "open", password: null });
    const etag = (await setup(open).app.request("/to/alex-and-sam")).headers.get("ETag")!;

    for (const value of ["*", etag]) {
      const response = await setup().app.request("/to/alex-and-sam", {
        headers: { "If-None-Match": value },
      });

      expect(response.status, value).toBe(200);
      expectGate(await response.text());
    }
  });

  it("the_password_sets_the_cookie_and_redirects", async () => {
    const response = await unlock({ password: " SUN; FLOWER=É🌻 ", page: "travel" });

    expect(response.status).toBe(303);
    expect(response.headers.get("Location")).toBe("/to/alex-and-sam/travel");
    const [cookie, ...attributes] = response.headers.get("Set-Cookie")!.split("; ");
    expect(cookie).toMatch(/^dearest_gate=/);
    expect(attributes.sort()).toEqual([
      "HttpOnly",
      "Max-Age=7776000",
      "Path=/to/alex-and-sam",
      "SameSite=Lax",
      "Secure",
    ]);

    const page = await setup().app.request("/to/alex-and-sam/travel", {
      headers: { Cookie: cookie!, "If-None-Match": "*" },
    });

    expect(page.status).toBe(200);
    expectPrivate(page);
    expect(await page.text()).toContain("Travel block");

    const changed = await setup(found({ password: "new password" })).app.request(
      "/to/alex-and-sam/travel",
      { headers: { Cookie: cookie! } },
    );

    expectGate(await changed.text());
  });

  it("after_the_unlock_an_unknown_page_gives_404", async () => {
    const response = await setup().app.request("/to/alex-and-sam/unknown", {
      headers: { Cookie: await cookieOf() },
    });

    expect(response.status).toBe(404);
    expectPrivate(response);
    expect(await response.text()).toContain("Page not found");
  });

  it("a_wrong_password_shows_the_error", async () => {
    const response = await unlock({ password: "wrong", page: "travel" });
    const html = await response.text();

    expect(response.status).toBe(403);
    expectPrivate(response);
    expect(response.headers.get("Set-Cookie")).toBeNull();
    expectGate(html);
    expect(html).toContain(ERROR);
    expect(html).toContain('value="travel"');
  });

  it.each(["//evil.com", "../x", "_gate", "https://evil.com", undefined])(
    "a_bad_page_value_goes_to_home %s",
    async (page) => {
      const fields = { password: PASSWORD, ...(page === undefined ? {} : { page }) };

      const response = await unlock(fields);

      expect(response.status).toBe(303);
      expect(response.headers.get("Location")).toBe("/to/alex-and-sam");

      const failed = await (await unlock({ ...fields, password: "wrong" })).text();

      expect(failed).toContain('name="page" value=""');
    },
  );

  const file = new FormData();
  file.set("password", new File([PASSWORD], "password.txt"));

  it.each<[string, RequestInit]>([
    ["no body", {}],
    ["a file", { body: file }],
    [
      "a broken multipart body",
      { headers: { "Content-Type": "multipart/form-data; boundary=x" }, body: "broken" },
    ],
  ])("a_bad_form_shows_the_error: %s", async (_, init) => {
    const response = await setup().app.request("/to/alex-and-sam/_unlock", {
      method: "POST",
      ...init,
    });
    const html = await response.text();

    expect(response.status).toBe(403);
    expectGate(html);
    expect(html).toContain(ERROR);
  });

  it("a_large_form_gives_413", async () => {
    const response = await unlock({ password: "a".repeat(20 * 1024) });

    expect(response.status).toBe(413);
    expect(response.headers.get("Set-Cookie")).toBeNull();
  });

  it("an_open_site_needs_no_password", async () => {
    const open = found({ securityLevel: "open", password: PASSWORD });

    const response = await unlock({ password: "wrong", page: "travel" }, open);

    expect(response.status).toBe(303);
    expect(response.headers.get("Location")).toBe("/to/alex-and-sam/travel");
    expect(response.headers.get("Set-Cookie")).toBeNull();

    for (const path of ["/to/alex-and-sam/travel", "/to/alex-and-sam/unknown"]) {
      const page = await setup(open).app.request(path);

      expect(page.headers.get("X-Robots-Tag"), path).toBeNull();
    }
  });

  it("get_unlock_goes_to_the_site", async () => {
    const { app, getSite } = setup();

    const response = await app.request("/to/alex-and-sam/_unlock");

    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe("/to/alex-and-sam");
    expect(getSite).not.toHaveBeenCalled();
  });

  it.each<[string, number, SiteResult]>([
    ["missing", 404, { kind: "missing" }],
    ["pin", 404, found({ securityLevel: "pin" })],
    ["unavailable", 503, { kind: "unavailable" }],
  ])("unlock_of_a_site_that_is_not_there: %s", async (_, status, result) => {
    const response = await unlock({ password: PASSWORD }, result);

    expect(response.status).toBe(status);
    expect(response.headers.get("Set-Cookie")).toBeNull();
  });

  it.each(["GET", "POST"])("a_bad_slug_gives_404_without_a_fetch: %s", async (method) => {
    const { app, getSite } = setup();

    for (const slug of ["a_b", "Alex-And-Sam", "%2F%2Fevil.com"]) {
      const response = await app.request(`/to/${slug}/_unlock`, { method });

      expect(response.status, slug).toBe(404);
    }
    expect(getSite).not.toHaveBeenCalled();
  });

  it("a_password_site_without_a_document_shows_the_form", async () => {
    const response = await setup(found({ document: null })).app.request("/to/alex-and-sam");
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toMatch(/<h1[^>]*>Alex &amp; Sam<\/h1>/);
    expect(html).toContain('action="/to/alex-and-sam/_unlock"');
  });

  it("a_site_with_no_password_stays_locked", async () => {
    const locked = found({ password: null });

    const page = await setup(locked).app.request("/to/alex-and-sam", {
      headers: { Cookie: "dearest_gate=" },
    });
    const response = await unlock({ password: "" }, locked);

    expectGate(await page.text());
    expect(response.status).toBe(403);
    expect(response.headers.get("Set-Cookie")).toBeNull();
  });
});
