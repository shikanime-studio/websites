import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";

// Vite finds the files that TypeScript imports without an ending. Node doesn't.
await runnerImport(fileURLToPath(new URL("seed.ts", import.meta.url)));
