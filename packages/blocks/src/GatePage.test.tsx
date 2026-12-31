import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";
import type { SiteBlock, SiteDocument } from "./document";
import { GatePage } from "./GatePage";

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

const sitePage = (id: string, slug: string, title: string, block: SiteBlock, kind = "page") => ({
  id,
  kind,
  slug,
  title,
  blocks: [block],
});
const gate = sitePage("gate", "_gate", "Secret gate", text("b1", "Welcome"), "gate");
const home = sitePage("home", "", "Start title", text("b2", "Home block"));
const travel = sitePage("travel", "travel", "Travel title", text("b3", "Travel block"));

function render(pages: SiteDocument["pages"] = [gate, home, travel], failed?: boolean) {
  const document: SiteDocument = {
    schemaVersion: 1,
    theme: { background: "#1e2433", accent: "#e0b872" },
    pages,
  };
  return renderToStaticMarkup(
    <GatePage
      name="Alex & Sam"
      document={document}
      action="/x/_unlock"
      pageSlug="travel"
      failed={failed}
    />,
  );
}

const h1Of = (html: string) => [...html.matchAll(/<h1[^>]*>(.*?)<\/h1>/g)].map((match) => match[1]);
const inputOf = (html: string, name: string) =>
  html.match(new RegExp(`<input [^>]*name="${name}"[^>]*>`))![0];

const ERROR = "That password is not correct. Try again.";

describe("GatePage", () => {
  it("shows_the_names_the_text_and_the_form", () => {
    const html = render();

    expect(h1Of(html)).toEqual(["Alex &amp; Sam"]);
    expect(html).toMatch(/<h1 class="[^"]*hidden[^"]*">/);
    expect(html).toMatch(/<h2[^>]*>Welcome<\/h2>/);
    const form = html.match(/<form [^>]*>/)![0];
    expect(form).toContain('method="post"');
    expect(form).toContain('action="/x/_unlock"');
    expect(html).toMatch(/<label[^>]*>Password<input /);
    const input = inputOf(html, "password").toLowerCase();
    for (const attribute of [
      'type="text"',
      'required=""',
      'autocomplete="off"',
      'autocapitalize="none"',
      'autocorrect="off"',
      'spellcheck="false"',
    ]) {
      expect(input).toContain(attribute);
    }
    expect(input).not.toContain("autofocus");
    expect(inputOf(html, "page")).toContain('type="hidden"');
    expect(inputOf(html, "page")).toContain('value="travel"');
    expect(html).toMatch(/<button type="submit"[^>]*>Open the website<\/button>/);
  });

  it("shows_nothing_of_the_other_pages", () => {
    const html = render();

    expect(html).not.toContain("<nav");
    for (const hidden of [
      "Start title",
      "Home block",
      "Travel title",
      "Travel block",
      "Secret gate",
    ]) {
      expect(html).not.toContain(hidden);
    }
  });

  it("shows_the_form_without_a_gate_page", () => {
    const html = render([]);

    expect(h1Of(html)).toEqual(["Alex &amp; Sam"]);
    expect(html).toContain("<form ");
  });

  it("uses_the_theme", () => {
    expect(render()).toMatch(/^<div [^>]*style="[^"]*--site-color-background:#1e2433/);
  });

  it("shows_the_error_after_a_wrong_password", () => {
    const html = render(undefined, true);
    const input = inputOf(html, "password");
    const id = html.match(new RegExp(`<p [^>]*id="([^"]+)"[^>]*>${ERROR}</p>`))![1];

    expect(html).toMatch(new RegExp(`<p [^>]*role="alert"[^>]*>${ERROR}</p>`));
    expect(input).toContain('aria-invalid="true"');
    expect(input).toContain(`aria-describedby="${id}"`);
    expect(input.toLowerCase()).toContain("autofocus");

    const first = render();
    expect(first).not.toContain(ERROR);
    expect(first).not.toContain('role="alert"');
    expect(first).not.toContain("aria-invalid");
    expect(first).not.toContain("aria-describedby");
  });

  it("skips_a_block_that_does_not_parse", () => {
    const bad = { id: "b4", type: "photo", content: { heading: "Hidden" } };

    const html = render([{ ...gate, blocks: [bad, text("b5", "Welcome")] }]);

    expect(html).not.toContain("Hidden");
    expect(html).toMatch(/<h2[^>]*>Welcome<\/h2>/);
  });
});

describe("GatePage edit parts", () => {
  it("shows_the_edit_parts_before_the_form", () => {
    const document: SiteDocument = { schemaVersion: 1, pages: [gate, home] };
    const html = renderToStaticMarkup(
      <GatePage
        name="A"
        document={document}
        action=""
        pageSlug=""
        editing={{ blocks: <b>blocks</b> }}
      />,
    );

    expect(html).toContain("<b>blocks</b><form");
    expect(html).not.toContain("Welcome");
  });
});
