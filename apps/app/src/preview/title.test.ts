import { describe, expect, it } from "vite-plus/test";
import { pageTitleText } from "./title";

describe("pageTitleText", () => {
  it.each([
    ["Travel", "Travel"],
    ["By\ncar", "By car"],
    ["By\r\n\r\ncar", "By car"],
    // A space at the end stays, because the couple can type the next word.
    ["By ", "By "],
  ])("page_title_is_one_line: %j", (typed, title) => {
    expect(pageTitleText(typed)).toBe(title);
  });
});
