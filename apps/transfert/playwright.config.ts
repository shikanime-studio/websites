import process from "node:process";
import { defineConfig } from "@playwright/test";

const port = 5173;

export default defineConfig({
  testDir: "./e2e",
  use: {
    baseURL: `http://localhost:${String(port)}`,
    // Without a language, Chromium drops names that are not in English.
    launchOptions: { env: { ...process.env, LC_ALL: "C.UTF-8" } },
  },
  webServer: {
    command: `pnpm db:migrate:local && node e2e/seed.ts && pnpm dev --port ${String(port)}`,
    url: `http://localhost:${String(port)}`,
    reuseExistingServer: false,
    timeout: 120_000,
    // Wrangler asks before it migrates, unless nobody is there to answer.
    env: { CI: "true" },
  },
});
