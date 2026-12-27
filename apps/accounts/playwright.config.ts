import process from "node:process";
import { defineConfig } from "@playwright/test";
import { studioBrowserTests } from "@shikanime-studio/config/playwright";
import { developmentSite } from "@shikanime-studio/design/ports";

const accounts = studioBrowserTests({
  app: "accounts",
  command: "pnpm db:migrate:local && pnpm dev",
  env: { VITE_SITE: developmentSite("accounts") },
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
