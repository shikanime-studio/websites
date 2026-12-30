import process from "node:process";
import { defineConfig } from "@playwright/test";
import tests from "./playwright.config";

/**
 * Takes the pictures of the guide again, with `pnpm pictures`, after Fade has
 * changed how it looks. `CHROMIUM` names a browser other than Playwright's.
 */
const { CHROMIUM } = process.env;

export default defineConfig({
  ...tests,
  testDir: "./tests/pictures",
  testIgnore: [],
  retries: 0,
  fullyParallel: true,
  use: {
    ...tests.use,
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 2,
  },
  projects: (tests.projects ?? [])
    .filter(({ name }) => name === "chromium")
    .map(({ use }) => ({
      name: "pictures",
      use: {
        ...use,
        launchOptions: {
          ...use?.launchOptions,
          ...(CHROMIUM && { executablePath: CHROMIUM }),
        },
      },
    })),
});
