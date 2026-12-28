import { describe, expect, it } from "vite-plus/test";
import { previewScale } from "./previewSize";

describe("previewScale", () => {
  it.each([
    [640, 1280, 0.5],
    [390, 390, 1],
    // The preview does not scale up.
    [900, 390, 1],
    // A hidden panel has no width.
    [0, 390, 1],
  ])("scales a space of %d px for a page of %d px to %d", (available, width, scale) => {
    expect(previewScale(available, width)).toBe(scale);
  });
});
