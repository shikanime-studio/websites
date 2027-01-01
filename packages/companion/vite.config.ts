import { defineConfig } from "vite";

/** One file that Node runs as it is. */
export default defineConfig({
  ssr: { noExternal: true },
  build: {
    ssr: "src/main.ts",
    target: "node22",
    rollupOptions: { output: { entryFileNames: "studio-companion.js" } },
  },
});
