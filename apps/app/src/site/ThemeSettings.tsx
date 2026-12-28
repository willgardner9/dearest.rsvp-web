import "@dearest/blocks/fonts.css";
import {
  contrast,
  FONT_PAIRS,
  THEME_PRESETS,
  themeStyle,
  type PresetId,
  type SiteTheme,
  type ThemeValues,
} from "@dearest/blocks";
import {
  Accordion,
  Box,
  ColorInput,
  Group,
  Paper,
  Select,
  Stack,
  Text,
  UnstyledButton,
} from "@mantine/core";
import { CheckIcon } from "@phosphor-icons/react";
import { useEffect, useId, useRef, useState } from "react";
import { colorFromText, isPresetInUse } from "./theme";
import classes from "./ThemeSettings.module.css";

const COLOR_ERROR = "Enter a colour, for example #9c3d54.";
const CONTRAST_WARNING =
  "This accent colour is hard to read on this background. Guests can miss your links.";

// The theme of the website. It applies to all pages.
export function ThemeSettings({
  theme,
  disabled,
  onPreset,
  onChange,
  onDragging,
}: {
  theme: SiteTheme;
  disabled: boolean;
  onPreset: (preset: PresetId) => void;
  onChange: (changes: Partial<ThemeValues>) => void;
  onDragging: (dragging: boolean) => void;
}) {
  const presetLabel = useId();
  const startDrag = useDrag(onDragging);
  const hardToRead = contrast(theme.accent, theme.background) < 4.5;

  return (
    <Paper withBorder>
      <Accordion variant="unstyled">
        <Accordion.Item value="theme">
          <Accordion.Control>Theme</Accordion.Control>
          <Accordion.Panel>
            <Stack gap="sm">
              <div role="group" aria-labelledby={presetLabel}>
                <Text id={presetLabel} size="sm" fw={500} mb={4}>
                  Preset
                </Text>
                <div className={classes.presets}>
                  {THEME_PRESETS.map((preset) => (
                    <UnstyledButton
                      key={preset.id}
                      className={classes.preset}
                      // The button gets the colours and the fonts of its preset.
                      style={themeStyle(preset)}
                      aria-pressed={isPresetInUse(theme, preset.id)}
                      disabled={disabled}
                      onClick={() => onPreset(preset.id)}
                    >
                      <span className={classes.dot} aria-hidden="true" />
                      {preset.name}
                    </UnstyledButton>
                  ))}
                </div>
              </div>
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
              <Select
                label="Fonts"
                data={FONT_PAIRS.map((pair) => ({ value: pair.id, label: pair.name }))}
                value={theme.fonts}
                allowDeselect={false}
                disabled={disabled}
                onChange={(value) => {
                  const pair = FONT_PAIRS.find((item) => item.id === value);
                  if (pair) onChange({ fonts: pair.id });
                }}
                renderOption={({ option, checked }) => (
                  <Group gap="xs" wrap="nowrap">
                    <span
                      style={{
                        fontFamily: FONT_PAIRS.find((pair) => pair.id === option.value)?.heading,
                      }}
                    >
                      {option.label}
                    </span>
                    {checked && <CheckIcon size={16} aria-hidden="true" />}
                  </Group>
                )}
              />
            </Stack>
          </Accordion.Panel>
        </Accordion.Item>
      </Accordion>
    </Paper>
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
