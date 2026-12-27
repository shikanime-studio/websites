import process from "node:process";
import { defineConfig } from "@playwright/test";
import { DriveOwner } from "./tests/e2e/people";

const port = 5173;

export default defineConfig({
  testDir: "./tests/e2e",
  use: {
    baseURL: `http://localhost:${String(port)}`,
    // Without a language, Chromium drops names that are not in English.
    launchOptions: { env: { ...process.env, LC_ALL: "C.UTF-8" } },
  },
  webServer: {
    command: `pnpm db:migrate:local && node tests/e2e/seed.ts && pnpm dev --port ${String(port)}`,
    url: `http://localhost:${String(port)}`,
    reuseExistingServer: false,
    timeout: 120_000,
    // Wrangler asks before it migrates, unless nobody is there to answer.
    env: {
      CI: "true",
      // Nothing here is a secret: it only serves the people of this run.
      CLOUDFLARE_INCLUDE_PROCESS_ENV: "true",
      BETTER_AUTH_SECRET: "only-for-the-browser-tests-0123456789",
      ACCOUNTS_CLIENT_SECRET: "unused",
      DRIVE_OWNERS: DriveOwner,
    },
  },
});
