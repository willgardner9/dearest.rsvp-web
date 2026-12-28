import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";
import * as v from "valibot";
import { RichTextView } from "./RichTextView";
import { isEmptyRichText, isSafeHref, richTextSchema, type RichTextDoc } from "./richText";

const parse = (input: unknown) => v.parse(richTextSchema, input);
const fails = (input: unknown) => !v.safeParse(richTextSchema, input).success;
const render = (input: unknown) => renderToStaticMarkup(<RichTextView doc={parse(input)} />);

const doc = (...content: unknown[]) => ({ type: "doc", content });
const paragraph = (...content: unknown[]) => ({ type: "paragraph", content });
const text = (value: string, ...marks: unknown[]) => ({ type: "text", text: value, marks });
const link = (href: string) => ({ type: "link", attrs: { href } });
const item = (...content: unknown[]) => ({ type: "listItem", content });
const bulletList = (...content: unknown[]) => ({ type: "bulletList", content });

describe("isSafeHref", () => {
  it.each(["https://a.com", "http://a.com", "HTTPS://A.COM", "mailto:a@b.com", "tel:+441234"])(
    "is_safe_href: accepts %j",
    (href) => {
      expect(isSafeHref(href)).toBe(true);
    },
  );

  it.each([
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    " javascript:alert(1)",
    "java\nscript:alert(1)",
    "data:text/html,x",
    "//a.com",
    "/a",
    "www.a.com",
    "",
  ])("is_safe_href: rejects %j", (href) => {
    expect(isSafeHref(href)).toBe(false);
  });
});

describe("richTextSchema", () => {
  it("parses_tiptap_json", () => {
    const input = doc(
      paragraph(
        text("a", { type: "bold" }, { type: "italic" }),
        text("b", {
          type: "link",
          attrs: { href: "https://a.com", target: "_blank", rel: "noopener", class: null },
        }),
        { type: "hardBreak", marks: [{ type: "bold" }] },
        { type: "text", text: "c" },
      ),
      { type: "orderedList", attrs: { start: 3, type: null }, content: [item(paragraph())] },
      { type: "orderedList", content: [] },
      { type: "paragraph" },
      { type: "bulletList" },
      { type: "bulletList", content: [{ type: "listItem" }] },
    );

    expect(parse(input)).toStrictEqual({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "a", marks: [{ type: "bold" }, { type: "italic" }] },
            { type: "text", text: "b", marks: [link("https://a.com")] },
            { type: "hardBreak" },
            { type: "text", text: "c", marks: [] },
          ],
        },
        {
          type: "orderedList",
          attrs: { start: 3 },
          content: [{ type: "listItem", content: [{ type: "paragraph", content: [] }] }],
        },
        { type: "orderedList", attrs: { start: 1 }, content: [] },
        { type: "paragraph", content: [] },
        { type: "bulletList", content: [] },
        { type: "bulletList", content: [{ type: "listItem", content: [] }] },
      ],
    });
    expect(parse({ type: "doc" })).toStrictEqual({ type: "doc", content: [] });
  });

  it("removes_empty_text_nodes", () => {
    const input = doc(
      paragraph(text(""), text("a"), text("", { type: "bold" })),
      bulletList(item(paragraph(text("")))),
    );

    expect(parse(input)).toStrictEqual({
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "a", marks: [] }] },
        {
          type: "bulletList",
          content: [{ type: "listItem", content: [{ type: "paragraph", content: [] }] }],
        },
      ],
    });
  });

  it.each([
    ["no attrs", undefined],
    ["null attrs", null],
    ["a null start", { start: null }],
    ["a text start", { start: "3" }],
    ["a fraction", { start: 1.5 }],
  ])("gives_a_list_the_start_1: %s", (_name, attrs) => {
    const input = doc({ type: "orderedList", attrs, content: [] });

    expect(parse(input)).toStrictEqual({
      type: "doc",
      content: [{ type: "orderedList", attrs: { start: 1 }, content: [] }],
    });
  });

  it.each([
    ["an unknown node type", doc({ type: "heading", content: [] })],
    ["an unknown mark", doc(paragraph(text("a", { type: "underline" })))],
    ["an unsafe link", doc(paragraph(text("a", link("javascript:alert(1)"))))],
    ["a list in a list item", doc(bulletList(item(bulletList(item(paragraph())))))],
    ["a string", "text"],
  ])("rejects_unknown_input: %s", (_name, input) => {
    expect(fails(input)).toBe(true);
  });
});

describe("RichTextView", () => {
  it("renders_each_node", () => {
    const input = doc(
      paragraph(
        text("bold", { type: "bold" }),
        text("italic", { type: "italic" }),
        text("link", link("https://a.com")),
        { type: "hardBreak" },
        text("plain"),
      ),
      bulletList(item(paragraph(text("one"))), item(paragraph(text("two")), paragraph(text("2b")))),
      { type: "orderedList", attrs: { start: 3 }, content: [item(paragraph(text("three")))] },
    );

    expect(render(input)).toBe(
      '<p><strong>bold</strong><em>italic</em><a href="https://a.com" rel="nofollow">link</a><br/>plain</p>' +
        "<ul><li>one</li><li><p>two</p><p>2b</p></li></ul>" +
        '<ol start="3"><li>three</li></ol>',
    );
  });

  it("puts_the_first_mark_outside", () => {
    const input = doc(paragraph(text("a", link("https://a.com"), { type: "bold" })));

    expect(render(input)).toBe(
      '<p><a href="https://a.com" rel="nofollow"><strong>a</strong></a></p>',
    );
  });

  it("escapes_text", () => {
    expect(render(doc(paragraph(text("<script>"))))).toBe("<p>&lt;script&gt;</p>");
  });

  it("empty_paragraph_keeps_its_line", () => {
    const input = doc(paragraph(text("a")), paragraph(), paragraph(text("b")));

    expect(render(input)).toBe("<p>a</p><p><br/></p><p>b</p>");
  });
});

describe("isEmptyRichText", () => {
  const empty = (input: unknown) => isEmptyRichText(parse(input) as RichTextDoc);

  it.each([
    ["no nodes", doc()],
    ["empty paragraphs", doc(paragraph(), paragraph({ type: "hardBreak" }))],
    ["spaces only", doc(paragraph(text("  "), text("\u00a0")))],
    ["an empty list item", doc(bulletList(item(paragraph())))],
  ])("is_empty_rich_text: true for %s", (_name, input) => {
    expect(empty(input)).toBe(true);
  });

  it.each([
    ["one letter", doc(paragraph(text("a")))],
    ["one letter in a list", doc(bulletList(item(paragraph(text("a")))))],
  ])("is_empty_rich_text: false for %s", (_name, input) => {
    expect(empty(input)).toBe(false);
  });
});
