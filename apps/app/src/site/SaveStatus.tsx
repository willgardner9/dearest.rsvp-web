import { Group, Text, Tooltip, VisuallyHidden } from "@mantine/core";
import { ArrowsClockwiseIcon, CheckIcon, CloudSlashIcon } from "@phosphor-icons/react";
import type { SaveState } from "./draftSaver";
import classes from "./SaveStatus.module.css";

/**
 * The save state of the draft as an icon. A screen reader gets the text. An error also
 * shows the text, because the couple must see that the changes are not safe.
 */
export function SaveStatus({ kind }: { kind: SaveState["kind"] }) {
  const busy = kind === "unsaved" || kind === "saving";
  const failed = kind === "error" || kind === "conflict";
  const label = busy ? "Saving…" : failed ? "Not saved" : "Saved";
  const Icon = busy ? ArrowsClockwiseIcon : failed ? CloudSlashIcon : CheckIcon;

  return (
    <Tooltip label={label} events={{ hover: true, focus: true, touch: true }}>
      <Group gap={6} c={failed ? "red" : "dimmed"} role="status" tabIndex={0}>
        {/* The key starts the animation again for each new icon. */}
        <Icon
          key={label}
          size={20}
          aria-hidden="true"
          className={busy ? classes.spin : classes.pop}
        />
        {failed ? <Text size="sm">{label}</Text> : <VisuallyHidden>{label}</VisuallyHidden>}
      </Group>
    </Tooltip>
  );
}
