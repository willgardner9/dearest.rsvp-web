// The widths of the devices in the preview, in CSS pixels.
const DEVICE_WIDTHS = { phone: 390, tablet: 768 } as const;

/** "desktop" is the width of the space that the page has. Thus its text keeps the real size. */
export type PreviewDevice = "desktop" | keyof typeof DEVICE_WIDTHS;

/** Give the width of the page for `device`, in a space of `available` px. */
export function previewWidth(device: PreviewDevice, available: number): number {
  return device === "desktop" ? available : DEVICE_WIDTHS[device];
}

/** Give the scale that makes a page of `width` px fit in a space of `available` px. */
export function previewScale(available: number, width: number): number {
  // A hidden panel has no width. A scale of 0 makes the height of the iframe infinite.
  if (available <= 0) return 1;
  return Math.min(1, available / width);
}
