import { componentTests } from "@shikanime-studio/config/vitest";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: componentTests({
    pages: [
      "src/boites/access.spec.ts",
      "src/boites/permission.spec.ts",
      "src/handover/hand-over.spec.ts",
      "src/quiet-page.spec.ts",
      "src/sitemap.spec.ts",
    ],
  }),
});
