import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { zipSync } from "fflate";
import { defineConfig } from "vite";

const outDir = "dist";
const extension = "studio.mcpb";

/** One file that Node runs as it is, with what an assistant installs it by. */
export default defineConfig({
  publicDir: "bundle",
  ssr: { noExternal: true },
  build: {
    outDir,
    ssr: "src/main.ts",
    target: "node22",
    rollupOptions: { output: { entryFileNames: "studio-mcp.js" } },
  },
  plugins: [
    {
      // An extension for Claude is a zip with a manifest.
      name: "pack-extension",
      closeBundle() {
        const files = readdirSync(outDir).filter((name) => name !== extension);
        const contents = files.map(
          (name) =>
            [name, new Uint8Array(readFileSync(join(outDir, name)))] as const,
        );
        writeFileSync(
          join(outDir, extension),
          zipSync(Object.fromEntries(contents)),
        );
      },
    },
  ],
});
