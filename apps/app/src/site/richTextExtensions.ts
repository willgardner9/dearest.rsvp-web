import { textblockTypeInputRule } from "@tiptap/core";
import { Heading } from "@tiptap/extension-heading";
import { Link } from "@tiptap/extension-link";
import { ListItem } from "@tiptap/extension-list";
import { StarterKit } from "@tiptap/starter-kit";
import { isSafeHref } from "@dearest/blocks";
import { normalizeHref } from "./linkHref";

// True if an address that a user typed or pasted can become a link.
const canLink = (text: string) => normalizeHref(text) !== null;

// The link control gives the text that the user typed. Change it to a safe address.
const SafeLink = Link.extend({
  // Pasted HTML keeps its address as it is. Thus this rule accepts a safe address only.
  parseHTML() {
    return [
      {
        tag: "a[href]",
        getAttrs: (element) => (isSafeHref(element.getAttribute("href") ?? "") ? null : false),
      },
    ];
  },
  addCommands() {
    const commands = this.parent!();
    return {
      ...commands,
      setLink: (attributes) => (props) => {
        const href = normalizeHref(attributes.href);
        return href === null ? false : commands.setLink!({ ...attributes, href })(props);
      },
    };
  },
});

// The text that makes a heading at the start of a line.
export const HEADING_SHORTCUTS: { find: RegExp; level: 2 | 3 }[] = [
  { find: /^#\s$/, level: 2 },
  { find: /^##\s$/, level: 3 },
];

// A block has two heading levels. A pasted `h1` becomes the first level.
const BlockHeading = Heading.extend({
  addAttributes() {
    return { level: { default: 2, rendered: false } };
  },
  parseHTML() {
    return [
      { tag: "h1", attrs: { level: 2 } },
      { tag: "h2", attrs: { level: 2 } },
      { tag: "h3", attrs: { level: 3 } },
    ];
  },
  addInputRules() {
    return HEADING_SHORTCUTS.map(({ find, level }) =>
      textblockTypeInputRule({ find, type: this.type, getAttributes: { level } }),
    );
  },
});

// The editor can only make the nodes and marks of the rich text format.
// `trailingNode` changes a document when the editor opens, so it is off.
export const extensions = [
  StarterKit.configure({
    heading: false,
    blockquote: false,
    code: false,
    codeBlock: false,
    horizontalRule: false,
    strike: false,
    underline: false,
    link: false,
    listItem: false,
    trailingNode: false,
  }),
  // A list does not nest.
  BlockHeading.configure({ levels: [2, 3] }),
  ListItem.extend({ content: "paragraph" }),
  SafeLink.configure({
    openOnClick: false,
    defaultProtocol: "https",
    // The two checks get the raw text, such as `www.hotel.com`. The link then gets
    // the full address, with `defaultProtocol` or `mailto:`.
    isAllowedUri: canLink,
    // A paste of an address on selected text uses this check, not `isAllowedUri`.
    shouldAutoLink: canLink,
  }),
];
