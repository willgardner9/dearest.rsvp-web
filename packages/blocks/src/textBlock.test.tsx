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
  it("reads_only_the_body", () => {
    const defaults = { body: { type: "doc", content: [] } };

    expect(textBlock.defaults).toStrictEqual(defaults);
    expect(v.parse(textBlock.schema, {})).toStrictEqual(defaults);
    expect(v.parse(textBlock.schema, { heading: "Travel" })).toStrictEqual(defaults);
  });

  it("renders_the_body", () => {
    expect(render({ body })).toMatch(/^<section[^>]*><div[^>]*><p>Hello<\/p><\/div><\/section>$/);
  });

  it("renders_nothing_without_text", () => {
    expect(render({})).toBe("");
    expect(render({ body: emptyBody })).toBe("");
  });
});
