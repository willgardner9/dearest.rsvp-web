import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";
import type { SiteDocument, SitePageData } from "./document";
import { SitePage } from "./SitePage";

const text = (id: string, heading: string) => ({
  id,
  type: "text",
  content: {
    body: {
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: heading }] },
      ],
    },
  },
});

function render(blocks: SitePageData["blocks"] | undefined) {
  const page = blocks && { id: "p1", kind: "home", slug: "", title: "Home", blocks };
  const document: SiteDocument = { schemaVersion: 1, pages: page ? [page] : [] };
  return renderToStaticMarkup(
    <SitePage name="Alex & Sam" document={document} page={page} hrefOf={hrefOf} />,
  );
}

const hrefOf = (page: SitePageData) => `/x/${page.slug}`;

const sitePage = (id: string, slug: string, title: string, kind = "page") => ({
  id,
  kind,
  slug,
  title,
  blocks: [],
});
const gate = sitePage("gate", "welcome", "Secret gate", "gate");
const home = sitePage("home", "", "Home");
const travel = sitePage("travel", "travel", "Travel");

function renderSite(page: SitePageData, pages = [gate, home, travel], theme?: unknown) {
  const document: SiteDocument = { schemaVersion: 1, theme, pages };
  return renderToStaticMarkup(
    <SitePage name="Alex & Sam" document={document} page={page} hrefOf={hrefOf} />,
  );
}

const navOf = (html: string) => html.match(/<nav[^>]*>.*<\/nav>/)![0];
const linksTo = (html: string, href: string) =>
  [...html.matchAll(/<a [^>]*>/g)].map(([tag]) => tag).filter((tag) => tag.includes(`"${href}"`));
const h1Of = (html: string) => [...html.matchAll(/<h1[^>]*>(.*?)<\/h1>/g)].map((match) => match[1]);

const headings = (html: string) =>
  [...html.matchAll(/<h2[^>]*>(.*?)<\/h2>/g)].map((match) => match[1]);

describe("SitePage", () => {
  it("shows_the_name_in_the_h1", () => {
    const html = render([]);

    expect(html).toMatch(/^<div[^>]*><main[^>]*><h1[^>]*>Alex &amp; Sam<\/h1><\/main><\/div>$/);
  });

  it("shows_the_blocks_in_the_document_order", () => {
    const html = render([text("b2", "Travel"), text("b1", "Gifts")]);

    expect(headings(html)).toEqual(["Travel", "Gifts"]);
  });

  it("skips_a_block_that_does_not_parse", () => {
    const bad = { id: "b1", type: "photo", content: { heading: "Hidden" } };

    const html = render([bad, text("b2", "Travel")]);

    expect(html).not.toContain("Hidden");
    expect(headings(html)).toEqual(["Travel"]);
  });

  it("shows_only_the_name_with_no_page", () => {
    const html = render(undefined);

    expect(html).toMatch(/^<div[^>]*><main[^>]*><h1[^>]*>Alex &amp; Sam<\/h1><\/main><\/div>$/);
  });

  it("one_page_shows_no_navigation", () => {
    const html = renderSite(home, [gate, home]);

    expect(html).not.toContain("<nav");
    expect(html).not.toContain("<header");
  });

  it("navigation_links_all_pages", () => {
    const html = renderSite(home);

    expect(html).toContain('<nav aria-label="Pages"');
    expect(html).toContain('href="/x/"');
    expect(html).toContain('href="/x/travel"');
    expect(html).not.toContain("Secret gate");
  });

  it("marks_the_current_page", () => {
    const nav = navOf(renderSite(travel));
    const current = linksTo(nav, "/x/travel");
    const others = linksTo(nav, "/x/");

    expect(current).not.toHaveLength(0);
    expect(others).not.toHaveLength(0);
    for (const tag of current) expect(tag).toContain('aria-current="page"');
    for (const tag of others) expect(tag).not.toContain("aria-current");
  });

  it("home_has_the_names_only_for_a_screen_reader", () => {
    const html = renderSite(home);

    expect(h1Of(html)).toEqual(["Alex &amp; Sam"]);
    expect(html).toMatch(/<h1 class="[^"]*hidden[^"]*">Alex &amp; Sam<\/h1>/);
  });

  it("other_page_has_its_title_as_the_h1", () => {
    const html = renderSite(travel);

    expect(h1Of(html)).toEqual(["Travel"]);
    expect(html).not.toContain("Alex");
  });

  const styleOfRoot = (html: string) => html.match(/^<div [^>]*style="([^"]*)"/)![1];

  it("a_site_without_a_theme_has_the_classic_look", () => {
    const style = styleOfRoot(render([]));

    expect(style).toContain("--site-color-background:#ffffff");
    expect(style).toContain("--site-color-text:#2b2622");
    expect(style).toContain("--site-color-accent:#9c3d54");
    expect(style).toContain("--site-font-heading:Georgia, serif");
    expect(style).toContain("--site-font-body:system-ui, sans-serif");
  });

  it.each([
    ["one page", [home]],
    ["navigation", [home, travel]],
  ])("the_theme_sets_the_properties_of_the_page: %s", (_name, pages) => {
    const style = styleOfRoot(
      renderSite(home, pages, { background: "#1e2433", accent: "#e0b872" }),
    );

    expect(style).toContain("--site-color-background:#1e2433");
    expect(style).toContain("--site-color-text:#ffffff");
    expect(style).toContain("--site-color-accent:#e0b872");
  });

  it("a_bad_theme_does_not_reach_the_style", () => {
    const html = renderSite(home, [home], { accent: "red;background:url(//x)" });

    expect(html).not.toContain("url(//x)");
  });
});

describe("SitePage after", () => {
  it.each([
    ["one page", [home]],
    ["navigation", [home, travel]],
  ])("shows_the_part_after_the_blocks_in_main: %s", (_name, pages) => {
    const page = { ...home, blocks: [text("b1", "Travel")] };
    const document: SiteDocument = { schemaVersion: 1, pages };
    const html = renderToStaticMarkup(
      <SitePage name="A" document={document} page={page} hrefOf={hrefOf} after={<b>after</b>} />,
    );

    expect(html).toMatch(/<\/h2>.*<b>after<\/b><\/main>/);
  });
});

describe("SitePage edit parts", () => {
  it("shows_the_edit_parts", () => {
    const document: SiteDocument = { schemaVersion: 1, pages: [home, travel] };
    const html = renderToStaticMarkup(
      <SitePage
        name="A"
        document={document}
        page={travel}
        hrefOf={hrefOf}
        editing={{ title: <i>title</i>, blocks: <b>blocks</b> }}
      />,
    );

    expect(h1Of(html)).toEqual(["<i>title</i>"]);
    expect(html).toContain("<b>blocks</b></main>");
  });
});
