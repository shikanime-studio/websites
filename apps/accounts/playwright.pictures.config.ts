import process from "node:process";
import { defineConfig } from "@playwright/test";
import studio from "./playwright.studio.config";

/**
 * Takes the pictures of the guides of Accounts, Links, Sorties, Support and Transfert
 * again, with `pnpm pictures`, after one of them has changed how it looks. `CHROMIUM`
 * names a browser other than Playwright's.
 */
const { CHROMIUM } = process.env;

export default defineConfig({
  ...studio,
  testDir: "./tests/pictures",
  webServer: {
    ...studio.webServer,
    command: "node scripts/start-studio.mjs transfert sorties links support",
  },
  projects: [
    {
      name: "pictures",
      use: {
        ...studio.projects?.at(-1)?.use,
        viewport: { width: 900, height: 680 },
        deviceScaleFactor: 2,
        trace: "off",
        ...(CHROMIUM && { launchOptions: { executablePath: CHROMIUM } }),
      },
    },
  ],
});
