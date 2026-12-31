import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

/** What the server writes, which reads the request and no page. */
const written = "src/components/navigation/StudioHeader.spec.tsx";

// As `componentTests` in `packages/config`, which is built on this package.
export default defineConfig({
  // `studio` is what is written by hand, and not `studio.js`, built from it.
  resolve: { extensions: [".ts", ".tsx", ".mjs", ".js", ".json"] },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "node",
          environment: "node",
          include: ["src/**/*.spec.ts", written],
        },
      },
      {
        extends: true,
        test: {
          name: "browser",
          include: ["src/**/*.spec.tsx"],
          exclude: [written],
          browser: {
            enabled: true,
            headless: true,
            instances: [{ browser: "chromium" }],
            provider: playwright(),
            screenshotFailures: false,
          },
        },
      },
    ],
  },
});
