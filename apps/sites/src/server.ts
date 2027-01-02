// Start the server of the guest sites.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import "@dearest/blocks/base.css";
import { serve } from "@hono/node-server";
import { createApp } from "./app";
import { loadAssets } from "./assets";
import { createGuestApi } from "./guestApi";
import { createSiteSource } from "./siteSource";
import "./styles.css";

const apiUrl = process.env.API_INTERNAL_URL;
if (!apiUrl) {
  console.error("sites: set the API_INTERNAL_URL variable");
  process.exit(1);
}
const port = Number(process.env.PORT || 3000);

const app = createApp({
  getSite: createSiteSource({ apiUrl }),
  guests: createGuestApi({ apiUrl }),
  assets: loadAssets(fileURLToPath(new URL(".", import.meta.url))),
  // A new build changes this file. Thus each ETag changes too.
  version: createHash("sha256")
    .update(readFileSync(fileURLToPath(import.meta.url)))
    .digest("base64url"),
});

const server = serve({ fetch: app.fetch, port }, (info) => {
  console.log(`sites: the server listens on port ${info.port}`);
});

for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}
