import { readTheme } from "@dearest/blocks";
import { expect, test } from "vite-plus/test";
import { applyPreset, changeTheme, colorFromText, isPresetInUse } from "./theme";

const start = { schemaVersion: 1 as const, pages: [], note: "keep" };
const own = {
  ...start,
  theme: { preset: "garden", accent: "#111111", fonts: "jost", note: "keep" },
};

test("apply_preset_removes_the_own_values_and_keeps_unknown_fields", () => {
  expect(applyPreset(own, "evening")).toEqual({
    ...start,
    theme: { preset: "evening", note: "keep" },
  });
});

test("apply_the_same_preset_removes_the_own_values", () => {
  expect(applyPreset(own, "garden")).toEqual({
    ...start,
    theme: { preset: "garden", note: "keep" },
  });
});

test("apply_preset_with_no_effect_gives_the_same_document", () => {
  expect(applyPreset(start, "classic")).toBe(start);
});

test("change_theme_adds_the_theme", () => {
  expect(changeTheme(start, { accent: "#123456" })).toEqual({
    ...start,
    theme: { preset: "classic", accent: "#123456" },
  });
});

test("change_theme_keeps_the_other_values", () => {
  expect(changeTheme(own, { background: "#222222" }).theme).toEqual({
    ...own.theme,
    background: "#222222",
  });
});

test("change_theme_with_no_effect_gives_the_same_document", () => {
  expect(changeTheme(own, { accent: "#111111" })).toBe(own);
});

test("change_theme_replaces_a_bad_theme", () => {
  for (const theme of [null, [], "x"]) {
    expect(changeTheme({ ...start, theme }, { fonts: "jost" }).theme).toEqual({
      preset: "classic",
      fonts: "jost",
    });
  }
});

test("the_edits_do_not_change_the_input", () => {
  const before = structuredClone(own);
  applyPreset(own, "evening");
  changeTheme(own, { background: "#222222" });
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

test("is_preset_in_use", () => {
  const garden = readTheme({ ...start, theme: { preset: "garden" } });
  expect(isPresetInUse(garden, "garden")).toBe(true);
  expect(isPresetInUse(readTheme(own), "garden")).toBe(false);
  expect(isPresetInUse(garden, "modern")).toBe(false);
});
