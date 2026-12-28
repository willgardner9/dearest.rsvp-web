import { isSafeHref } from "@dearest/blocks";
import { describe, expect, it } from "vite-plus/test";
import { normalizeHref } from "./linkHref";

describe("normalizeHref", () => {
  it.each([
    ["https://a.com/x", "https://a.com/x"],
    [" www.hotel.com ", "https://www.hotel.com"],
    ["hotel.com/rooms?a=1", "https://hotel.com/rooms?a=1"],
    ["sam@example.com", "mailto:sam@example.com"],
    ["mailto:a@b.com", "mailto:a@b.com"],
    ["tel:+44123", "tel:+44123"],
  ])("changes %j to a safe address", (input, expected) => {
    const href = normalizeHref(input);
    expect(href).toBe(expected);
    expect(isSafeHref(href!)).toBe(true);
  });

  it.each(["javascript:alert(1)", "data:text/html,x", "our hotel", "hotel", ""])(
    "rejects %j",
    (input) => {
      expect(normalizeHref(input)).toBeNull();
    },
  );
});
