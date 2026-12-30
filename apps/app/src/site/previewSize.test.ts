import { describe, expect, it } from "vite-plus/test";
import { previewScale, previewWidth } from "./previewSize";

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

describe("previewWidth", () => {
  it.each([
    ["fit", 912, 912],
    ["phone", 912, 390],
    ["tablet", 912, 768],
    ["desktop", 912, 1280],
  ] as const)("gives %s in a space of %d px the width %d", (device, available, width) => {
    expect(previewWidth(device, available)).toBe(width);
  });
});
