import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { readHidden, saveHidden } from "./addPanel";

describe("add panel", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("shows_at_first_and_remembers_that_the_user_hid_it", () => {
    const values = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    });
    expect(readHidden()).toBe(false);
    saveHidden(true);
    expect(readHidden()).toBe(true);
    saveHidden(false);
    expect(readHidden()).toBe(false);
  });

  it("survives_a_storage_that_throws", () => {
    const fail = () => {
      throw new Error("denied");
    };
    vi.stubGlobal("localStorage", { getItem: fail, setItem: fail });
    expect(() => saveHidden(true)).not.toThrow();
    expect(readHidden()).toBe(false);
  });
});
