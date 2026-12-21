import { defineConfig } from "vite-plus";

// `vp build` makes the CSS. `vp build --ssr` makes one server file with all dependencies.
export default defineConfig(({ isSsrBuild }) => ({
  base: "/to/_assets/",
  publicDir: false,
  build: isSsrBuild
    ? { outDir: "dist/server", rollupOptions: { output: { entryFileNames: "server.mjs" } } }
    : {
        outDir: "dist/client",
        assetsDir: "",
        // Not the default `.vite/` folder: the CI artifact upload drops hidden files.
        manifest: "manifest.json",
        rollupOptions: { input: "src/styles.css" },
      },
  ssr: { noExternal: true },
  define: isSsrBuild ? { "process.env.NODE_ENV": JSON.stringify("production") } : {},
}));
