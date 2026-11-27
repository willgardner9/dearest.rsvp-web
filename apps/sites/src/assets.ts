// Load the files that the client build made.
import { readFileSync } from "node:fs";
import { extname, join } from "node:path";

export type Assets = {
  cssHref: string;
  files: Map<string, { body: Uint8Array<ArrayBuffer>; contentType: string }>;
};

// The key of the style sheet in the manifest.
const CSS_ENTRY = "src/styles.css";
// This path is the same as `base` in `vite.config.ts`.
const BASE_PATH = "/to/_assets/";

const CONTENT_TYPES: Record<string, string> = { ".css": "text/css; charset=utf-8" };

type ManifestEntry = { file: string; css?: string[]; assets?: string[] };

export function loadAssets(clientDir: string): Assets {
  const manifest: Record<string, ManifestEntry> = JSON.parse(
    readFileSync(join(clientDir, "manifest.json"), "utf8"),
  );
  const css = manifest[CSS_ENTRY];
  if (!css) throw new Error(`The manifest does not have the entry ${CSS_ENTRY}`);

  const files: Assets["files"] = new Map();
  for (const entry of Object.values(manifest)) {
    for (const file of [entry.file, ...(entry.css ?? []), ...(entry.assets ?? [])]) {
      files.set(file, {
        body: new Uint8Array(readFileSync(join(clientDir, file))),
        contentType: CONTENT_TYPES[extname(file)] ?? "application/octet-stream",
      });
    }
  }
  return { cssHref: `${BASE_PATH}${css.file}`, files };
}
