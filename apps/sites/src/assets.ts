// Load the CSS and the asset files that the build made.
import { readFileSync } from "node:fs";
import { extname, join } from "node:path";

export type Assets = {
  cssHref: string;
  files: Map<string, { body: Uint8Array<ArrayBuffer>; contentType: string }>;
};

// The key of the server entry in the manifest.
const SERVER_ENTRY = "src/server.ts";
// This path is the same as `base` in `vite.config.ts`.
const BASE_PATH = "/to/_assets/";

const CONTENT_TYPES: Record<string, string> = {
  ".css": "text/css; charset=utf-8",
  ".woff2": "font/woff2",
};

type ManifestEntry = { file: string; css?: string[]; assets?: string[] };

export function loadAssets(buildDir: string): Assets {
  const manifest: Record<string, ManifestEntry> = JSON.parse(
    readFileSync(join(buildDir, "manifest.json"), "utf8"),
  );
  const css = manifest[SERVER_ENTRY]?.css?.[0];
  if (!css) throw new Error(`The manifest does not have the CSS of ${SERVER_ENTRY}`);

  const files: Assets["files"] = new Map();
  // WARNING: Do not add `entry.file`. It is the server code.
  for (const entry of Object.values(manifest)) {
    for (const file of [...(entry.css ?? []), ...(entry.assets ?? [])]) {
      files.set(file, {
        body: new Uint8Array(readFileSync(join(buildDir, file))),
        contentType: CONTENT_TYPES[extname(file)] ?? "application/octet-stream",
      });
    }
  }
  return { cssHref: `${BASE_PATH}${css}`, files };
}
