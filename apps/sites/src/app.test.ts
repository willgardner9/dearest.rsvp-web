import { describe, expect, it, vi } from "vite-plus/test";
import { createApp } from "./app";
import type { Assets } from "./assets";
import type { PublishedSite, SiteResult, SiteSource } from "./siteSource";

const textBlock = (id: string, heading: string, text: string) => ({
  id,
  type: "text",
  content: {
    heading,
    body: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] },
  },
});

function documentWith(
  pages: { id: string; kind: string; slug: string; title?: string; blocks: unknown[] }[],
): PublishedSite["document"] {
  return {
    schemaVersion: 1,
    pages: pages.map((page) => ({ title: page.id, ...page })),
  } as PublishedSite["document"];
}

const travel = textBlock("b1", "Travel", "Take the train.");

const site: PublishedSite = {
  name: "Alex & Sam",
  publishedAt: "2026-11-27T10:00:00Z",
  securityLevel: "open",
  password: null,
  weddingDate: null,
  document: documentWith([{ id: "home", kind: "home", slug: "", blocks: [travel] }]),
};

const css = "h1 { overflow-wrap: anywhere; }";
const assets: Assets = {
  cssHref: "/to/_assets/styles-abc123.css",
  files: new Map([
    [
      "styles-abc123.css",
      { body: new TextEncoder().encode(css), contentType: "text/css; charset=utf-8" },
    ],
  ]),
};

const found = (changes: Partial<PublishedSite> = {}): SiteResult => ({
  kind: "found",
  site: { ...site, ...changes },
});

// Make an app with a fake `getSite` that always gives the same result.
function setup(result: SiteResult = found(), build = { assets, version: "build-1" }) {
  const getSite = vi.fn<SiteSource>(async () => result);
  const app = createApp({ getSite, ...build });
  return { app, getSite };
}

async function etagOf(result?: SiteResult, build?: { assets: Assets; version: string }) {
  const response = await setup(result, build).app.request("/to/alex-and-sam");
  return response.headers.get("ETag")!;
}

describe("createApp", () => {
  it("shows_the_names", async () => {
    const { app, getSite } = setup();

    const response = await app.request("/to/alex-and-sam");
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toMatch(/^text\/html; charset=utf-8$/i);
    expect(response.headers.get("Cache-Control")).toBe("no-cache");
    expect(response.headers.get("ETag")).toMatch(/^W\/"[\w-]{43}"$/);
    expect(html.startsWith("<!DOCTYPE html>")).toBe(true);
    expect(html).toContain('<html lang="en">');
    expect(html).toMatch(/<meta charset="utf-8"\/>/i);
    expect(html).toContain('<meta name="viewport" content="width=device-width, initial-scale=1"/>');
    expect(html).toContain("<title>Alex &amp; Sam</title>");
    expect(html).toContain('<link rel="stylesheet" href="/to/_assets/styles-abc123.css"/>');
    expect(html).toMatch(/<main[^>]*>.*<h1[^>]*>Alex &amp; Sam<\/h1>.*<\/main>/);
    expect(getSite.mock.calls).toEqual([["alex-and-sam"]]);
  });

  it("escapes_the_name", async () => {
    const { app } = setup(found({ name: "<script>alert(1)</script>" }));

    const html = await (await app.request("/to/alex-and-sam")).text();

    expect(html).not.toContain("<script");
    expect(html).toMatch(/<h1[^>]*>&lt;script&gt;alert\(1\)&lt;\/script&gt;<\/h1>/);
  });

  it.each<SiteResult>([found(), { kind: "missing" }, { kind: "unavailable" }])(
    "ships_no_javascript: $kind",
    async (result) => {
      const html = await (await setup(result).app.request("/to/alex-and-sam")).text();

      expect(html).toContain("<h1");
      expect(html).not.toContain("<script");
    },
  );

  it("shows_the_blocks_of_the_home_page", async () => {
    const { app } = setup();

    const html = await (await app.request("/to/alex-and-sam")).text();

    expect(html).toMatch(/<h2[^>]*>Travel<\/h2>/);
    expect(html).toContain("<p>Take the train.</p>");
    expect(html).not.toContain("<script");
  });

  it("does_not_show_the_gate_page", async () => {
    const document = documentWith([
      { id: "gate", kind: "gate", slug: "gate", blocks: [textBlock("b2", "Gate", "Gate text.")] },
      { id: "home", kind: "home", slug: "", blocks: [travel] },
    ]);
    const { app } = setup(found({ document }));

    const html = await (await app.request("/to/alex-and-sam")).text();

    expect(html).toContain("Take the train.");
    expect(html).not.toContain("Gate text.");
  });

  it("bad_document_shows_the_names", async () => {
    const { app } = setup(found({ document: null }));

    const response = await app.request("/to/alex-and-sam");

    expect(response.status).toBe(200);
    expect(await response.text()).toMatch(/<h1[^>]*>Alex &amp; Sam<\/h1>/);
  });

  it("preloads_the_fonts_of_the_theme", async () => {
    const document = { ...site.document!, theme: { preset: "evening" } };
    const { app } = setup(found({ document }));

    const html = await (await app.request("/to/alex-and-sam")).text();
    const links = html.match(/<link[^>]*rel="preload"[^>]*>/g) ?? [];

    expect(links).toHaveLength(2);
    for (const link of links) {
      expect(link).toContain('as="font"');
      expect(link).toContain('type="font/woff2"');
      expect(link).toMatch(/ crossorigin=/i);
    }
    expect(links[0]).toContain("playfair-display-latin-wght-normal");
    expect(links[1]).toContain("source-sans-3-latin-wght-normal");
  });

  it.each([
    ["no theme", found()],
    ["no document", found({ document: null })],
  ])("a_site_without_a_theme_preloads_no_font: %s", async (_, result) => {
    const response = await setup(result).app.request("/to/alex-and-sam");

    expect(response.status).toBe(200);
    expect(await response.text()).not.toContain('rel="preload"');
  });

  // A phone can scroll past the page. The body then shows, so it needs the same background.
  it("gives_the_body_the_background_of_the_theme", async () => {
    const document = { ...site.document!, theme: { preset: "evening" } };

    const html = await (await setup(found({ document })).app.request("/to/alex-and-sam")).text();
    const missing = await setup({ kind: "missing" }).app.request("/to/alex-and-sam");

    expect(/<body[^>]*>/.exec(html)?.[0]).toContain("#1e2433");
    expect(await missing.text()).toContain("<body>");
  });

  it("accepts_a_final_slash", async () => {
    const { app, getSite } = setup();

    const response = await app.request("/to/alex-and-sam/");

    expect(response.status).toBe(200);
    expect(getSite.mock.calls).toEqual([["alex-and-sam"]]);
  });

  it("redirects_capital_letters", async () => {
    const { app, getSite } = setup();

    const response = await app.request("/to/Alex-And-Sam");

    expect(response.status).toBe(301);
    expect(response.headers.get("Location")).toBe("/to/alex-and-sam");
    expect(getSite).not.toHaveBeenCalled();
  });

  it("rejects_bad_slugs_without_a_fetch", async () => {
    const { app, getSite } = setup();
    const paths = [
      "/to/a_b",
      "/to/ab",
      "/to/a%2F..%2Fb",
      "/to/A_B",
      "/to/-alex",
      "/to/alex--sam",
      `/to/${"a".repeat(64)}`,
    ];

    for (const path of paths) {
      const response = await app.request(path);

      expect(response.status, path).toBe(404);
    }
    expect(getSite).not.toHaveBeenCalled();
  });

  it.each(["abc", "a".repeat(63)])("accepts_a_slug_at_the_length_limit: %s", async (slug) => {
    const response = await setup().app.request(`/to/${slug}`);

    expect(response.status).toBe(200);
  });

  it("missing_site_gives_404", async () => {
    const { app } = setup({ kind: "missing" });

    const response = await app.request("/to/alex-and-sam");
    const html = await response.text();

    expect(response.status).toBe(404);
    expect(response.headers.get("Cache-Control")).toBe("no-cache");
    expect(html).toContain("<title>Page not found</title>");
    expect(html).toContain("<h1>Page not found</h1>");
    expect(html).toContain("Check the link in your invitation.");
  });

  it.each(["pin"])("locked_site_gives_404: %s", async (securityLevel) => {
    const { app } = setup(found({ securityLevel, password: "secret-word" }));

    const response = await app.request("/to/alex-and-sam");
    const html = await response.text();

    expect(response.status).toBe(404);
    expect(response.headers.get("Cache-Control")).toBe("no-cache");
    expect(response.headers.get("ETag")).toBeNull();
    expect(html).toContain("Page not found");
    expect(html).not.toContain("Alex");
    expect(html).not.toContain("secret-word");
  });

  it("unavailable_gives_503", async () => {
    const { app } = setup({ kind: "unavailable" });

    const response = await app.request("/to/alex-and-sam");
    const html = await response.text();

    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("Retry-After")).toBe("30");
    expect(html).toContain("<title>We cannot show this page now</title>");
    expect(html).toContain("<h1>We cannot show this page now</h1>");
    expect(html).toContain("Wait a minute and try again.");
  });

  it("matching_etag_gives_304", async () => {
    const { app } = setup();
    const etag = await etagOf();

    // The last value is the strong form. `If-None-Match` uses the weak comparison.
    for (const value of [etag, `W/"x", ${etag}`, etag.slice(2)]) {
      const response = await app.request("/to/alex-and-sam", {
        headers: { "If-None-Match": value },
      });

      expect(response.status, value).toBe(304);
      expect(response.headers.get("Cache-Control")).toBe("no-cache");
      expect(response.headers.get("ETag")).toBe(etag);
      expect(await response.text()).toBe("");
    }
  });

  it.each([
    ["version", found(), { assets, version: "build-2" }],
    [
      "cssHref",
      found(),
      { assets: { ...assets, cssHref: "/to/_assets/styles-def456.css" }, version: "build-1" },
    ],
    ["publishedAt", found({ publishedAt: "2026-11-27T11:00:00Z" }), undefined],
    ["name", found({ name: "Sam & Alex" }), undefined],
  ])("etag_changes_with_the_build: %s", async (_, result, build) => {
    const oldEtag = await etagOf();

    const response = await setup(result, build).app.request("/to/alex-and-sam", {
      headers: { "If-None-Match": oldEtag },
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("ETag")).not.toBe(oldEtag);
  });

  it("home_has_the_preview_tags", async () => {
    const { app } = setup(found({ weddingDate: "2027-06-12" }));

    const html = await (await app.request("/to/alex-and-sam")).text();
    const head = /<head>.*<\/head>/.exec(html)?.[0];

    expect(head).toContain('<meta property="og:type" content="website"/>');
    expect(head).toContain('<meta property="og:title" content="Alex &amp; Sam"/>');
    expect(head).toContain('<meta property="og:description" content="Saturday 12 June 2027"/>');
  });

  it("a_site_without_a_date_has_no_description", async () => {
    const html = await (await setup().app.request("/to/alex-and-sam")).text();

    expect(html).toContain('<meta property="og:title" content="Alex &amp; Sam"/>');
    expect(html).not.toContain("og:description");
  });

  it("escapes_the_name_in_the_tags", async () => {
    const { app } = setup(found({ name: '"><script>alert(1)</script>' }));

    const html = await (await app.request("/to/alex-and-sam")).text();

    expect(html).not.toContain("<script");
    expect(html).toContain(
      '<meta property="og:title" content="&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;"/>',
    );
  });

  it.each<SiteResult>([{ kind: "missing" }, { kind: "unavailable" }])(
    "an_error_page_has_no_preview_tags: $kind",
    async (result) => {
      const html = await (await setup(result).app.request("/to/alex-and-sam")).text();

      expect(html).not.toContain("og:");
    },
  );

  it("a_new_date_changes_the_etag", async () => {
    const etags = [
      await etagOf(),
      await etagOf(found({ weddingDate: "2027-06-12" })),
      await etagOf(found({ weddingDate: "2027-06-13" })),
    ];

    expect(new Set(etags).size).toBe(3);
  });

  it("serves_a_hashed_asset", async () => {
    const { app, getSite } = setup();

    const response = await app.request("/to/_assets/styles-abc123.css");

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("text/css; charset=utf-8");
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=31536000, immutable");
    expect(await response.text()).toBe(css);
    expect(getSite).not.toHaveBeenCalled();
  });

  it.each(["/to/_assets/manifest.json", "/to/_assets/..%2Fserver.mjs"])(
    "unknown_asset_gives_404: %s",
    async (path) => {
      const { app, getSite } = setup();

      const response = await app.request(path);

      expect(response.status).toBe(404);
      expect(response.headers.get("Cache-Control")).not.toContain("immutable");
      expect(getSite).not.toHaveBeenCalled();
    },
  );

  it("health_is_ok", async () => {
    const { app, getSite } = setup({ kind: "unavailable" });

    const response = await app.request("/to/_health");

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("ok");
    expect(getSite).not.toHaveBeenCalled();
  });

  it.each([
    ["GET", "/"],
    ["GET", "/to/"],
    ["POST", "/to/alex-and-sam"],
  ])("subpage_gives_404: %s %s", async (method, path) => {
    const { app, getSite } = setup();

    const response = await app.request(path, { method });

    expect(response.status).toBe(404);
    expect(await response.text()).toContain("Page not found");
    expect(getSite).not.toHaveBeenCalled();
  });

  describe("pages", () => {
    const platform = textBlock("b2", "Platform", "Platform two.");
    const gateText = textBlock("b3", "Gate", "Gate text.");
    const document = documentWith([
      { id: "gate", kind: "gate", slug: "welcome", title: "Welcome", blocks: [gateText] },
      { id: "home", kind: "home", slug: "", title: "Home", blocks: [travel] },
      { id: "travel", kind: "page", slug: "travel", title: "Travel", blocks: [platform] },
    ]);
    const withPages = () => found({ document });

    it.each(["/to/alex-and-sam/travel", "/to/alex-and-sam/travel/"])(
      "shows_a_page: %s",
      async (path) => {
        const { app } = setup(withPages());

        const response = await app.request(path);
        const html = await response.text();

        expect(response.status).toBe(200);
        expect(response.headers.get("Cache-Control")).toBe("no-cache");
        expect(response.headers.get("ETag")).toMatch(/^W\/"[\w-]{43}"$/);
        expect(html).toContain("<title>Travel – Alex &amp; Sam</title>");
        expect(html).toContain("Platform two.");
        expect(html).not.toContain("Take the train.");
        expect(html).not.toContain("Gate text.");
        expect(html).not.toContain("<script");
        expect(html).toContain('href="/to/alex-and-sam"');
        expect(html).toContain('href="/to/alex-and-sam/travel"');
      },
    );

    it("a_page_has_its_title_in_the_preview", async () => {
      const response = await setup(withPages()).app.request("/to/alex-and-sam/travel");

      expect(await response.text()).toContain(
        '<meta property="og:title" content="Travel – Alex &amp; Sam"/>',
      );
    });

    it.each([
      ["nope", withPages()],
      ["welcome", withPages()],
      ["travel", found({ document: null })],
    ])("unknown_page_gives_404: %s", async (page, result) => {
      const response = await setup(result).app.request(`/to/alex-and-sam/${page}`);

      expect(response.status).toBe(404);
      expect(response.headers.get("ETag")).toBeNull();
      expect(await response.text()).toContain("Page not found");
    });

    it.each(["_gate", "a%2Fb", "a--b", "a".repeat(64)])(
      "bad_page_slug_gives_404_without_a_fetch: %s",
      async (page) => {
        const { app, getSite } = setup(withPages());

        const response = await app.request(`/to/alex-and-sam/${page}`);

        expect(response.status).toBe(404);
        expect(getSite).not.toHaveBeenCalled();
      },
    );

    it("removed_page_gives_404_with_a_matching_etag", async () => {
      const etag = await etagOf(withPages());

      const response = await setup(withPages()).app.request("/to/alex-and-sam/nope", {
        headers: { "If-None-Match": etag },
      });

      expect(response.status).toBe(404);
    });

    it("matching_etag_on_a_page_gives_304", async () => {
      const { app } = setup(withPages());
      const first = await app.request("/to/alex-and-sam/travel");

      const response = await app.request("/to/alex-and-sam/travel", {
        headers: { "If-None-Match": first.headers.get("ETag")! },
      });

      expect(response.status).toBe(304);
    });

    it.each(["pin"])("locked_site_hides_its_pages: %s", async (securityLevel) => {
      const { app } = setup(found({ document, securityLevel }));

      const response = await app.request("/to/alex-and-sam/travel");
      const html = await response.text();

      expect(response.status).toBe(404);
      expect(html).not.toContain("Alex");
      expect(html).not.toContain("Travel");
    });

    it.each(["/to/Alex-And-Sam/Travel", "/to/alex-and-sam/Travel"])(
      "redirects_capital_letters_in_a_page_link: %s",
      async (path) => {
        const { app, getSite } = setup(withPages());

        const response = await app.request(path);

        expect(response.status).toBe(301);
        expect(response.headers.get("Location")).toBe("/to/alex-and-sam/travel");
        expect(getSite).not.toHaveBeenCalled();
      },
    );
  });

  it.each([
    [200, found()],
    [404, { kind: "missing" } as const],
  ])("has_security_headers: %i", async (status, result) => {
    const response = await setup(result).app.request("/to/alex-and-sam");

    expect(response.status).toBe(status);
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.get("X-Frame-Options")).toBe("DENY");
    expect(response.headers.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(response.headers.get("Permissions-Policy")).toBe(
      "camera=(), microphone=(), geolocation=()",
    );
  });
});
