import type { SiteDocument } from "@dearest/blocks";
import { Group, Switch, Tabs, useMantineTheme } from "@mantine/core";
import { useElementSize, useMediaQuery } from "@mantine/hooks";
import {
  ArrowsOutLineHorizontalIcon,
  DesktopIcon,
  DeviceMobileIcon,
  DeviceTabletIcon,
  type Icon,
} from "@phosphor-icons/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { previewMessage, readEditMessage, readSelectMessage } from "../preview/message";
import type { PageEdit } from "./draft";
import { previewScale, previewWidth, type PreviewDevice } from "./previewSize";
import classes from "./SitePreview.module.css";

const DEVICES: { value: PreviewDevice; label: string; icon: Icon }[] = [
  { value: "fit", label: "Fit", icon: ArrowsOutLineHorizontalIcon },
  { value: "phone", label: "Phone", icon: DeviceMobileIcon },
  { value: "tablet", label: "Tablet", icon: DeviceTabletIcon },
  { value: "desktop", label: "Desktop", icon: DesktopIcon },
];

type SitePreviewProps = {
  name: string;
  document: SiteDocument;
  pageId: string;
  /** True if the couple cannot edit the page. */
  locked: boolean;
  onSelectPage: (pageId: string) => void;
  onEdit: (edit: PageEdit) => void;
};

export function SitePreview({
  name,
  document,
  pageId,
  locked,
  onSelectPage,
  onEdit,
}: SitePreviewProps) {
  const [chosen, setChosen] = useState<PreviewDevice>("fit");
  // True shows the page as a guest sees it.
  const [preview, setPreview] = useState(false);
  const theme = useMantineTheme();
  // A narrow screen has no width control, so the page always fits.
  const wide = useMediaQuery(`(min-width: ${theme.breakpoints.lg})`, true, {
    getInitialValueInEffect: false,
  });
  const device = wide ? chosen : "fit";
  // The size must not include the padding of the frame area.
  const frame = useElementSize({ box: "content-box" });
  const iframe = useRef<HTMLIFrameElement>(null);

  // The number of edits that the frame sent since it loaded.
  const [received, setReceived] = useState(0);
  const mode = locked || preview ? "view" : "edit";

  const send = useCallback(
    (count: number) => {
      iframe.current?.contentWindow?.postMessage(
        previewMessage({ name, document, pageId, mode, received: count }),
        window.location.origin,
      );
    },
    [name, document, pageId, mode],
  );
  // The `load` event sends the draft to a new page. This effect sends each change. It also
  // answers an edit that has no effect, because `received` changes.
  useEffect(() => send(received), [send, received]);
  const load = () => {
    setReceived(0);
    send(0);
  };

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      // WARNING: Accept a message only from the preview in the iframe.
      if (event.origin !== window.location.origin) return;
      if (event.source !== iframe.current?.contentWindow) return;
      const edit = readEditMessage(event.data);
      if (edit) {
        onEdit(edit);
        setReceived((count) => count + 1);
        return;
      }
      const selected = readSelectMessage(event.data);
      if (selected !== null) onSelectPage(selected);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [onSelectPage, onEdit]);

  const width = previewWidth(device, frame.width);
  const scale = previewScale(frame.width, width);

  return (
    <Tabs
      value={device}
      onChange={(value) => setChosen(value as PreviewDevice)}
      className={classes.tabs}
    >
      <Group justify="space-between" wrap="nowrap">
        <Tabs.List visibleFrom="lg" aria-label="Preview width">
          {DEVICES.map(({ value, label, icon: DeviceIcon }) => (
            <Tabs.Tab
              key={value}
              value={value}
              leftSection={<DeviceIcon size={16} aria-hidden="true" />}
            >
              {label}
            </Tabs.Tab>
          ))}
        </Tabs.List>
        <Switch
          ml="auto"
          label="Preview"
          checked={preview}
          onChange={(event) => setPreview(event.currentTarget.checked)}
        />
      </Group>
      {/* One panel for all widths. Thus a new width does not load the page again. */}
      <Tabs.Panel value={device} className={classes.panel}>
        <div ref={frame.ref} className={classes.frame}>
          <iframe
            ref={iframe}
            className={classes.page}
            src="/preview.html"
            title="Website page"
            onLoad={load}
            style={{
              left: Math.max(0, (frame.width - width * scale) / 2),
              width,
              height: frame.height / scale,
              transform: `scale(${scale})`,
            }}
          />
        </div>
      </Tabs.Panel>
    </Tabs>
  );
}
