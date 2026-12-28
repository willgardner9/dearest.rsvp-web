import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { loadAssets } from "./assets";

const dirs: string[] = [];

// Make a folder that looks like the output of the build.
function buildDir(entry: object) {
  const dir = mkdtempSync(join(tmpdir(), "sites-assets-"));
  dirs.push(dir);
  writeFileSync(join(dir, "manifest.json"), JSON.stringify({ "src/server.ts": entry }));
  writeFileSync(join(dir, "server.mjs"), "// server code");
  writeFileSync(join(dir, "server-abc123.css"), "h1 {}");
  return dir;
}

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true });
});

describe("loadAssets", () => {
  it("serves_the_css_and_not_the_server_file", () => {
    const dir = buildDir({ file: "server.mjs", css: ["server-abc123.css"] });

    const { cssHref, files } = loadAssets(dir);

    expect(cssHref).toBe("/to/_assets/server-abc123.css");
    expect([...files.keys()]).toEqual(["server-abc123.css"]);
    expect(files.get("server-abc123.css")?.contentType).toBe("text/css; charset=utf-8");
  });

  it("serves_a_font_file", () => {
    const dir = buildDir({
      file: "server.mjs",
      css: ["server-abc123.css"],
      assets: ["jost-abc123.woff2"],
    });
    writeFileSync(join(dir, "jost-abc123.woff2"), "font");

    const { files } = loadAssets(dir);

    expect(files.get("jost-abc123.woff2")?.contentType).toBe("font/woff2");
  });

  it("fails_with_no_css", () => {
    const dir = buildDir({ file: "server.mjs" });

    expect(() => loadAssets(dir)).toThrow("src/server.ts");
  });
});
