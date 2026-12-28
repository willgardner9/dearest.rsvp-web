import { defineConfig } from "vite-plus";

// One build makes the server file and the CSS of the pages and the blocks.
// A separate CSS build drops the CSS modules of `@dearest/blocks`.
export default defineConfig({
  base: "/to/_assets/",
  publicDir: false,
  build: {
    ssr: "src/server.ts",
    ssrEmitAssets: true,
    outDir: "dist/server",
    assetsDir: "",
    // Not the default `.vite/` folder: the CI artifact upload drops hidden files.
    manifest: "manifest.json",
    rollupOptions: { output: { entryFileNames: "server.mjs" } },
  },
  ssr: { noExternal: true },
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
});
