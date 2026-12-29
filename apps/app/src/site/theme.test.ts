import { expect, test } from "vite-plus/test";
import { changeTheme, colorFromText, resetColors } from "./theme";

const start = { schemaVersion: 1 as const, pages: [], note: "keep" };
const own = {
  ...start,
  theme: { accent: "#111111", background: "#222222", note: "keep" },
};

test("reset_colors_removes_the_own_colours_and_keeps_unknown_fields", () => {
  expect(resetColors(own)).toEqual({ ...start, theme: { note: "keep" } });
});

test("reset_colors_with_no_effect_gives_the_same_document", () => {
  expect(resetColors(start)).toBe(start);
});

test("change_theme_adds_the_theme", () => {
  expect(changeTheme(start, { accent: "#123456" })).toEqual({
    ...start,
    theme: { accent: "#123456" },
  });
});

test("change_theme_keeps_the_other_values", () => {
  expect(changeTheme(own, { background: "#333333" }).theme).toEqual({
    ...own.theme,
    background: "#333333",
  });
});

test("change_theme_with_no_effect_gives_the_same_document", () => {
  expect(changeTheme(own, { accent: "#111111" })).toBe(own);
});

test("change_theme_replaces_a_bad_theme", () => {
  for (const theme of [null, [], "x"]) {
    expect(changeTheme({ ...start, theme }, { accent: "#123456" }).theme).toEqual({
      accent: "#123456",
    });
  }
});

test("the_edits_do_not_change_the_input", () => {
  const before = structuredClone(own);
  resetColors(own);
  changeTheme(own, { background: "#333333" });
  expect(own).toEqual(before);
});

test("color_from_text", () => {
  for (const text of ["9C3D54", " #9c3d54 ", "#9C3D54"]) {
    expect(colorFromText(text)).toBe("#9c3d54");
  }
  for (const text of ["", "#9c3", "red", "#9c3d5g"]) {
    expect(colorFromText(text)).toBeNull();
  }
});
