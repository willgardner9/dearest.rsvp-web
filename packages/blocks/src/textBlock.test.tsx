import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";
import * as v from "valibot";
import { textBlock } from "./textBlock";

const render = (input: unknown) =>
  renderToStaticMarkup(<textBlock.Component content={v.parse(textBlock.schema, input)} />);

const body = {
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text: "Hello" }] }],
};
const emptyBody = { type: "doc", content: [{ type: "paragraph" }] };

describe("textBlock", () => {
  it("fills_missing_fields", () => {
    const defaults = { heading: "", body: { type: "doc", content: [] } };

    expect(textBlock.defaults).toStrictEqual(defaults);
    expect(v.parse(textBlock.schema, {})).toStrictEqual(defaults);
  });

  it("renders_heading_and_body", () => {
    expect(render({ heading: "Travel", body })).toMatch(
      /^<section[^>]*><h2[^>]*>Travel<\/h2><div[^>]*><p>Hello<\/p><\/div><\/section>$/,
    );
  });

  it("omits_empty_parts", () => {
    for (const heading of ["", "   "]) {
      const html = render({ heading, body });
      expect(html).toContain("<p>Hello</p>");
      expect(html).not.toContain("<h2");
    }

    const html = render({ heading: "Travel", body: emptyBody });
    expect(html).toMatch(/^<section[^>]*><h2[^>]*>Travel<\/h2><\/section>$/);

    expect(render({})).toBe("");
    expect(render({ heading: " ", body: emptyBody })).toBe("");
  });
});
