import type { SiteDocument } from "@dearest/blocks";
import { SegmentedControl } from "@mantine/core";
import { useElementSize } from "@mantine/hooks";
import { useCallback, useEffect, useRef, useState } from "react";
import { previewMessage } from "../preview/message";
import { PREVIEW_WIDTHS, previewScale, type PreviewDevice } from "./previewSize";
import classes from "./SitePreview.module.css";

const DEVICES: { value: PreviewDevice; label: string }[] = [
  { value: "phone", label: "Phone" },
  { value: "tablet", label: "Tablet" },
  { value: "desktop", label: "Desktop" },
];

export function SitePreview({ name, document }: { name: string; document: SiteDocument }) {
  const [device, setDevice] = useState<PreviewDevice>("phone");
  // The size must not include the padding of the frame area.
  const frame = useElementSize({ box: "content-box" });
  const iframe = useRef<HTMLIFrameElement>(null);

  const send = useCallback(() => {
    iframe.current?.contentWindow?.postMessage(
      previewMessage({ name, document }),
      window.location.origin,
    );
  }, [name, document]);
  // The `load` event sends the draft to a new page. This effect sends each change.
  useEffect(send, [send]);

  const width = PREVIEW_WIDTHS[device];
  const scale = previewScale(frame.width, width);

  return (
    <>
      <SegmentedControl
        aria-label="Preview width"
        data={DEVICES}
        value={device}
        onChange={(value) => setDevice(value as PreviewDevice)}
      />
      <div ref={frame.ref} className={classes.frame}>
        <iframe
          ref={iframe}
          className={classes.page}
          src="/preview.html"
          title="Website preview"
          onLoad={send}
          style={{
            left: Math.max(0, (frame.width - width * scale) / 2),
            width,
            height: frame.height / scale,
            transform: `scale(${scale})`,
          }}
        />
      </div>
    </>
  );
}
