// The widths of the devices in the preview, in CSS pixels.
export const PREVIEW_WIDTHS = { phone: 390, tablet: 768, desktop: 1280 } as const;

export type PreviewDevice = keyof typeof PREVIEW_WIDTHS;

/** Give the scale that makes a page of `width` px fit in a space of `available` px. */
export function previewScale(available: number, width: number): number {
  // A hidden panel has no width. A scale of 0 makes the height of the iframe infinite.
  if (available <= 0) return 1;
  return Math.min(1, available / width);
}
