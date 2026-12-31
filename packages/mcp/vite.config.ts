import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Effect, Stream } from "effect";
import { defineConfig } from "vite";
// Vite reads this file by itself, and takes in only what is next to it.
import { write } from "../std/src/zip";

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
      async closeBundle() {
        const files = readdirSync(outDir).filter((name) => name !== extension);
        const entries = files.map((name) => ({
          name,
          contents: Stream.sync(() => readFileSync(join(outDir, name))),
        }));
        const zip = Stream.mkUint8Array(write(Stream.fromIterable(entries)));
        writeFileSync(join(outDir, extension), await Effect.runPromise(zip));
      },
    },
  ],
});
