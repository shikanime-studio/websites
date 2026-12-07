import { defineConfig } from "./src/index.ts";

// `manifest: "library"` describes the shape above, which is the same one
// `packages/design` and `packages/flags` use.
export default defineConfig({ manifest: "library" });
