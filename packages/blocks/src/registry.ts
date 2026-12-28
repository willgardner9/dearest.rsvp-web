import { createElement, type ReactNode } from "react";
import * as v from "valibot";
import type { SiteBlock } from "./document";
import { textBlock, type TextContent } from "./textBlock";

export type BlockDefinition<Content> = {
  type: string;
  schema: v.GenericSchema<unknown, Content>;
  defaults: Content;
  Component: (props: { content: Content }) => ReactNode;
  interactive?: boolean;
};

export type ParsedBlock = { id: string; type: "text"; content: TextContent };

// A Map has no inherited keys, so a name such as `constructor` is not a block type.
const definitions = new Map([[textBlock.type, textBlock]]);

/** Give `null` for an unknown type and for content that is not valid. */
export function parseBlock(block: SiteBlock): ParsedBlock | null {
  const definition = definitions.get(block.type);
  if (!definition) {
    return null;
  }
  const result = v.safeParse(definition.schema, block.content);
  return result.success ? { id: block.id, type: "text", content: result.output } : null;
}

export function renderBlock(block: ParsedBlock): ReactNode {
  const { Component } = definitions.get(block.type)!;
  return createElement(Component, { key: block.id, content: block.content });
}
