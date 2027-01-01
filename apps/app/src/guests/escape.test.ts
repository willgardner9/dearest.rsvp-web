import { describe, expect, it } from "vite-plus/test";
import { escapeCancels } from "./escape";

const press = (key: string, attributes: string[] = [], isComposing = false) => ({
  key,
  target: { hasAttribute: (name: string) => attributes.includes(name) },
  nativeEvent: { isComposing },
});

describe("escapeCancels", () => {
  it("cancels_only_on_escape", () => {
    expect(escapeCancels(press("Escape"))).toBe(true);
    expect(escapeCancels(press("Enter"))).toBe(false);
  });

  it("leaves_the_row_when_a_list_of_tags_is_open", () => {
    expect(escapeCancels(press("Escape", ["data-expanded"]))).toBe(false);
  });

  it("leaves_the_row_during_text_composition", () => {
    expect(escapeCancels(press("Escape", [], true))).toBe(false);
  });
});
