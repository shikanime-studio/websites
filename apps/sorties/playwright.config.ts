import process from "node:process";
import { defineConfig, devices } from "@playwright/test";
import { googlePort } from "./tests/e2e/google";

const { CI } = process.env;
const port = 3107;
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: "./tests/e2e",
  // The stand-in for Google listens on one port.
  workers: 1,
  reporter: "list",
  use: {
    baseURL,
    timezoneId: "Europe/Paris",
    trace: "on-first-retry",
  },
  webServer: {
    command: "pnpm db:migrate:local && pnpm dev --port 3107 --strictPort",
    url: baseURL,
    reuseExistingServer: !CI,
    timeout: 120_000,
    env: {
      VITE_SITE: baseURL,
      VITE_GOOGLE_API: `http://localhost:${googlePort}`,
      SORTIES_OFFLINE: "true",
      // Nothing here is a secret: it only signs the sessions of this run.
      CLOUDFLARE_INCLUDE_PROCESS_ENV: "true",
      BETTER_AUTH_SECRET: "only-for-the-browser-tests-0123456789",
      GOOGLE_CLIENT_SECRET: "unused",
      ACCOUNTS_CLIENT_SECRET: "unused",
    },
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
