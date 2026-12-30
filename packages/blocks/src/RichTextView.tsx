import { Fragment, type ReactNode } from "react";
import type { Inline, ListItem, Mark, RichTextDoc, RichTextNode } from "./richText";

// The content does not change after the render, so the index is a safe key.

function withMark(child: ReactNode, mark: Mark): ReactNode {
  switch (mark.type) {
    case "bold":
      return <strong>{child}</strong>;
    case "italic":
      return <em>{child}</em>;
    case "link":
      return (
        <a href={mark.attrs.href} rel="nofollow">
          {child}
        </a>
      );
  }
}

function renderInline(inline: Inline, key: number): ReactNode {
  if (inline.type === "hardBreak") {
    return <br key={key} />;
  }
  // The first mark is the outer element.
  return <Fragment key={key}>{inline.marks.reduceRight(withMark, inline.text)}</Fragment>;
}

// An empty paragraph has a line break, so it keeps its height.
function renderLine({ content }: { content: Inline[] }): ReactNode {
  return content.length > 0 ? content.map(renderInline) : <br />;
}

function renderItem({ content }: ListItem, key: number): ReactNode {
  return (
    <li key={key}>
      {content.length === 1
        ? renderLine(content[0])
        : content.map((paragraph, index) => <p key={index}>{renderLine(paragraph)}</p>)}
    </li>
  );
}

function renderNode(node: RichTextNode, key: number): ReactNode {
  switch (node.type) {
    case "paragraph":
      return <p key={key}>{renderLine(node)}</p>;
    case "heading": {
      const Tag = node.attrs.level === 2 ? "h2" : "h3";
      return <Tag key={key}>{renderLine(node)}</Tag>;
    }
    case "bulletList":
      return <ul key={key}>{node.content.map(renderItem)}</ul>;
    case "orderedList":
      return (
        <ol key={key} start={node.attrs.start}>
          {node.content.map(renderItem)}
        </ol>
      );
  }
}

export function RichTextView({ doc }: { doc: RichTextDoc }) {
  return doc.content.map(renderNode);
}
