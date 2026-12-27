import process from "node:process";
import { defineConfig, devices } from "@playwright/test";
import { studioBrowserTests } from "@shikanime-studio/config/playwright";
import { developmentSite } from "@shikanime-studio/design/ports";

const use = devices["Desktop Chrome"];

const accounts = studioBrowserTests({
  app: "accounts",
  command: "pnpm db:migrate:local && pnpm dev",
  env: { VITE_SITE: developmentSite("accounts") },
  projects: [
    // New dev servers compile the apps on their first load, and may reload
    // pages while they do. This gets it over with before the tests start.
    { name: "warm-up", testMatch: "warm-up.setup.ts", use },
    { name: "chromium", dependencies: ["warm-up"], use },
  ],
});

const { CI } = process.env;

export default defineConfig(accounts, {
  // One of the apps, for what happens between it and Accounts.
  webServer: {
    command: "node scripts/start-client.mjs",
    url: developmentSite("transfert"),
    reuseExistingServer: !CI,
    timeout: 120_000,
  },
});
