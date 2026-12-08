import { defineConfig } from "@shikanime-studio/eslint-config";

export default defineConfig({
  // Markdown tables here are hand-aligned so the source reads as a table.
  formatters: false,
  ignores: ["src/css/**", "src/worker-configuration.d.ts"],
});
