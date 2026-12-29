import { CLASSIC_THEME, contrast, type SiteTheme } from "@dearest/blocks";
import { Box, Button, ColorInput, Stack, Text } from "@mantine/core";
import { useEffect, useRef, useState } from "react";
import { colorFromText } from "./theme";

const COLOR_ERROR = "Enter a colour, for example #9c3d54.";
const CONTRAST_WARNING =
  "This accent colour is hard to read on this background. Guests can miss your links.";

// The colours of the website. They apply to all pages.
export function ThemeSettings({
  theme,
  disabled,
  onChange,
  onReset,
  onDragging,
}: {
  theme: SiteTheme;
  disabled: boolean;
  onChange: (changes: Partial<SiteTheme>) => void;
  onReset: () => void;
  onDragging: (dragging: boolean) => void;
}) {
  const startDrag = useDrag(onDragging);
  const hardToRead = contrast(theme.accent, theme.background) < 4.5;
  const isClassic =
    theme.accent === CLASSIC_THEME.accent && theme.background === CLASSIC_THEME.background;

  return (
    <Stack gap="sm">
      {/* The warning is in this element, so an empty warning adds no gap. */}
      <div>
        {/* React also sends the events of the colour picker portal to this element. */}
        <Box onPointerDown={startDrag}>
          <Stack gap="sm">
            <ColorField
              label="Accent colour"
              value={theme.accent}
              disabled={disabled}
              onChange={(accent) => onChange({ accent })}
            />
            <ColorField
              label="Background colour"
              value={theme.background}
              disabled={disabled}
              onChange={(background) => onChange({ background })}
            />
          </Stack>
        </Box>
        {/* The element is always there, so a screen reader tells a new warning. */}
        <Text role="status" size="sm" c="red.9" mt={hardToRead ? "sm" : 0}>
          {hardToRead && CONTRAST_WARNING}
        </Text>
      </div>
      <Button
        variant="default"
        style={{ alignSelf: "flex-start" }}
        disabled={disabled || isClassic}
        onClick={onReset}
      >
        Use Classic colours
      </Button>
    </Stack>
  );
}

// The field keeps a bad text, and the draft keeps the last good colour.
function ColorField({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: string;
  disabled: boolean;
  onChange: (color: string) => void;
}) {
  // `null` shows the value of the draft.
  const [text, setText] = useState<string | null>(null);

  const change = (next: string) => {
    const color = colorFromText(next);
    setText(color ? null : next);
    if (color) onChange(color);
  };

  return (
    <ColorInput
      label={label}
      format="hex"
      fixOnBlur={false}
      withEyeDropper={false}
      disabled={disabled}
      value={text ?? value}
      // The picker always opens below the input, so it does not hide the label. It hides
      // the text below the input, and a blur removes the error. Thus the error is above the
      // input.
      inputWrapperOrder={["label", "error", "input", "description"]}
      // `popoverProps` replaces the default of `ColorInput`, so give its transition again.
      popoverProps={{
        transitionProps: { transition: "fade", duration: 0 },
        middlewares: { flip: false, shift: true },
      }}
      // Only a bad text stays in the state.
      error={text === null ? null : COLOR_ERROR}
      onChange={change}
      onBlur={() => setText(null)}
    />
  );
}

// The preview iframe takes the pointer events, so a drag in the colour picker can stop
// there. This gives a function to call at the start of a drag. The drag ends when the
// pointer goes up, or when the component goes away.
function useDrag(onDragging: (dragging: boolean) => void): () => void {
  // Ends the drag that is in progress.
  const end = useRef<(() => void) | null>(null);
  useEffect(() => () => end.current?.(), []);

  return () => {
    if (end.current) return;
    const stop = () => {
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      end.current = null;
      onDragging(false);
    };
    end.current = stop;
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
    onDragging(true);
  };
}
