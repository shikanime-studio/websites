import type { ViteUserConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
import { playwright } from "@vitest/browser-playwright";

type Tests = NonNullable<ViteUserConfig["test"]>;

const inNode = "src/**/*.spec.ts";
const inPage = "src/**/*.spec.tsx";

/** Tests of what has no page: rules, files, addresses. */
export const moduleTests = {
  environment: "node",
  include: ["src/**/*.spec.{ts,tsx}"],
} satisfies Tests;

const start = /^@tanstack\/react-start(?:\/server)?$/;

export interface ComponentTestsOptions {
  /**
   * Tests that need a page although they are no `.spec.tsx`, such as those of
   * what is kept in `localStorage`.
   */
  readonly pages?: readonly string[];
}

/**
 * Tests of React components, in `.spec.tsx`, in a real browser without a
 * window. All others run in Node, which starts faster.
 */
export const componentTests = ({ pages = [] }: ComponentTestsOptions = {}) =>
  ({
    projects: [
      {
        extends: true,
        test: {
          name: "node",
          environment: "node",
          include: [inNode],
          exclude: [...pages],
        },
      },
      {
        extends: true,
        // A module that only Cloudflare has stops Vite's search for packages.
        // It would then meet them one by one, and reload the page during tests.
        optimizeDeps: { exclude: ["cloudflare:workers"] },
        resolve: {
          alias: [
            {
              find: start,
              replacement: fileURLToPath(
                new URL("start-on-page.ts", import.meta.url),
              ),
            },
          ],
        },
        test: {
          name: "browser",
          include: [inPage, ...pages],
          setupFiles: [
            fileURLToPath(new URL("clean-page.ts", import.meta.url)),
          ],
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
  }) satisfies Tests;
