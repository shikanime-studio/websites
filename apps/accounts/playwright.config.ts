import process from "node:process";
import { defineConfig } from "@playwright/test";
import { studioBrowserTests } from "@shikanime-studio/config/playwright";

const accounts = studioBrowserTests({
  port: 3101,
  command: "pnpm db:migrate:local && pnpm dev --port 3101 --strictPort",
  env: { VITE_SITE: "http://localhost:3101" },
});

const { CI } = process.env;

/** One of the apps, for what happens between it and Accounts. */
const app = "http://localhost:5173";

export default defineConfig(accounts, {
  webServer: {
    command: "node scripts/start-client.mjs",
    url: app,
    reuseExistingServer: !CI,
    timeout: 120_000,
  },
});
