import type { SiteDocument } from "@dearest/blocks";
import { Tabs } from "@mantine/core";
import { useElementSize } from "@mantine/hooks";
import { DesktopIcon, DeviceMobileIcon, DeviceTabletIcon, type Icon } from "@phosphor-icons/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { previewMessage, readEditMessage, readSelectMessage } from "../preview/message";
import type { PageEdit } from "./draft";
import { PREVIEW_WIDTHS, previewScale, type PreviewDevice } from "./previewSize";
import classes from "./SitePreview.module.css";

const DEVICES: { value: PreviewDevice; label: string; icon: Icon }[] = [
  { value: "phone", label: "Phone", icon: DeviceMobileIcon },
  { value: "tablet", label: "Tablet", icon: DeviceTabletIcon },
  { value: "desktop", label: "Desktop", icon: DesktopIcon },
];

type SitePreviewProps = {
  name: string;
  document: SiteDocument;
  pageId: string;
  onSelectPage: (pageId: string) => void;
  onEdit: (edit: PageEdit) => void;
};

export function SitePreview({ name, document, pageId, onSelectPage, onEdit }: SitePreviewProps) {
  const [device, setDevice] = useState<PreviewDevice>("phone");
  // The size must not include the padding of the frame area.
  const frame = useElementSize({ box: "content-box" });
  const iframe = useRef<HTMLIFrameElement>(null);

  // The number of edits that the frame sent since it loaded.
  const [received, setReceived] = useState(0);
  const mode = "view";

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

  const width = PREVIEW_WIDTHS[device];
  const scale = previewScale(frame.width, width);

  return (
    <Tabs
      value={device}
      onChange={(value) => setDevice(value as PreviewDevice)}
      className={classes.tabs}
    >
      <Tabs.List className={classes.list} aria-label="Preview width">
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
      {/* One panel for all widths. Thus a new width does not load the page again. */}
      <Tabs.Panel value={device} className={classes.panel}>
        <div ref={frame.ref} className={classes.frame}>
          <iframe
            ref={iframe}
            className={classes.page}
            src="/preview.html"
            title="Website preview"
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
