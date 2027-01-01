import { Box, Textarea, type TextareaProps } from "@mantine/core";
import {
  useCallback,
  useLayoutEffect,
  useRef,
  type ComponentPropsWithoutRef,
  type Ref,
} from "react";
import { TAG_COLOR } from "./cells";
import { highlight, type Kind, type Part } from "./highlight";

// Only colour and decoration. A change of weight or padding would move the text away from
// the text of the textarea.
export const KIND_STYLES: Record<Kind, { color?: string; backgroundColor?: string }> = {
  party: { color: "var(--mantine-color-indigo-7)" },
  tag: {
    color: `var(--mantine-color-${TAG_COLOR}-8)`,
    backgroundColor: `var(--mantine-color-${TAG_COLOR}-0)`,
  },
  plus: {
    color: "var(--mantine-color-orange-8)",
    backgroundColor: "var(--mantine-color-orange-0)",
  },
  contact: { color: "var(--mantine-color-gray-6)" },
};

export const KIND_NAMES: Record<Kind, string> = {
  party: "Party name",
  tag: "#tag",
  plus: "+1 plus one",
  contact: "Email or phone",
};

export const Highlighted = ({ parts }: { parts: Part[] }) =>
  parts.map((part, index) => (
    <span
      key={index}
      style={{
        ...(part.kind && KIND_STYLES[part.kind]),
        textDecoration: part.error ? "underline wavy var(--mantine-color-red-6)" : undefined,
      }}
    >
      {part.text}
    </span>
  ));

// The styles that decide where each character shows.
const COPIED = [
  "fontFamily",
  "fontSize",
  "fontWeight",
  "lineHeight",
  "letterSpacing",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
  "borderTopWidth",
  "borderRightWidth",
  "borderBottomWidth",
  "borderLeftWidth",
] as const;

type Props = Omit<TextareaProps, "value" | "ref"> &
  Omit<ComponentPropsWithoutRef<"textarea">, keyof TextareaProps> & {
    value: string;
    errorLines: ReadonlySet<number>;
    ref?: Ref<HTMLTextAreaElement>;
  };

/** A textarea with colours. A copy of the text with colours is behind clear text. */
export function HighlightedTextarea({ value, errorLines, ref, onScroll, ...props }: Props) {
  const box = useRef<HTMLTextAreaElement | null>(null);
  const back = useRef<HTMLDivElement>(null);

  const setBox = useCallback(
    (node: HTMLTextAreaElement | null) => {
      box.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  const align = useCallback(() => {
    const input = box.current;
    const copy = back.current;
    if (!input || !copy) return;
    const style = getComputedStyle(input);
    for (const name of COPIED) copy.style[name] = style[name];
    // The width does not include a scroll bar, so the lines break at the same places.
    const borders = input.offsetWidth - input.clientWidth;
    const hasBar = borders > 2 ? borders - 2 : 0;
    copy.style.width = `${input.offsetWidth - hasBar}px`;
    copy.style.height = `${input.offsetHeight}px`;
    copy.scrollTop = input.scrollTop;
  }, []);

  useLayoutEffect(align);
  useLayoutEffect(() => {
    const input = box.current;
    if (!input) return;
    // The size also changes with the window, and when the part shows again.
    const observer = new ResizeObserver(align);
    observer.observe(input);
    return () => observer.disconnect();
  }, [align]);

  return (
    <Box pos="relative">
      <Box
        ref={back}
        aria-hidden
        pos="absolute"
        top={0}
        left={0}
        style={{
          overflow: "hidden",
          whiteSpace: "pre-wrap",
          overflowWrap: "break-word",
          borderStyle: "solid",
          borderColor: "transparent",
          boxSizing: "border-box",
        }}
      >
        <Highlighted parts={highlight(value, errorLines)} />
        {/* An empty last line needs a character to have a height. */}{" "}
      </Box>
      <Textarea
        {...props}
        ref={setBox}
        value={value}
        spellCheck={false}
        onScroll={(event) => {
          align();
          onScroll?.(event);
        }}
        styles={{
          input: {
            position: "relative",
            background: "transparent",
            color: "transparent",
            caretColor: "var(--mantine-color-text)",
          },
        }}
      />
    </Box>
  );
}
