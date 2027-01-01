import { componentTests } from "@shikanime-studio/config/vitest";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: componentTests({
    pages: ["src/browser.spec.ts", "src/database.spec.ts"],
  }),
});
