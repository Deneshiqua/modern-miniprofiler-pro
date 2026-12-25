import { defineConfig } from "tsup";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    core: "src/core/index.ts",
    axios: "src/axios.ts",
    fetch: "src/fetch.ts",
  },
  format: ["esm"],
  dts: true,
  sourcemap: true,
  clean: true,
  treeshake: true,
  // Varsayilan store tum giris noktalarinda tek ornek kalsin diye ortak parca olarak ayrilir
  splitting: true,
  external: ["react", "react-dom", "react/jsx-runtime", "axios", "monaco-editor"],
});
