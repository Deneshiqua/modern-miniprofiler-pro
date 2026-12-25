import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

const src = (path: string) => fileURLToPath(new URL(`../src/${path}`, import.meta.url));

export default defineConfig({
  plugins: [react()],
  root: fileURLToPath(new URL(".", import.meta.url)),
  resolve: {
    alias: [
      // Demo, paketi kaynak koddan kullanir; CSS ise derlenmis (scoped) halidir
      { find: "modern-miniprofiler-pro/styles.css", replacement: fileURLToPath(new URL("../dist/styles.css", import.meta.url)) },
      { find: "modern-miniprofiler-pro/axios", replacement: src("axios.ts") },
      { find: "modern-miniprofiler-pro/fetch", replacement: src("fetch.ts") },
      { find: "modern-miniprofiler-pro/core", replacement: src("core/index.ts") },
      { find: /^modern-miniprofiler-pro$/, replacement: src("index.ts") },
    ],
  },
  server: {
    port: 5175,
    open: true,
    fs: {
      allow: [".."],
    },
  },
});
