import { devices } from "@playwright/test";
import { studioBrowserTests } from "@shikanime-studio/config/playwright";
import { googlePort } from "./tests/e2e/google";

const use = devices["Desktop Chrome"];

export default studioBrowserTests({
  app: "sorties",
  command: "pnpm db:migrate:local && pnpm dev",
  env: {
    VITE_SITE: "http://localhost:3107",
    VITE_GOOGLE_API: `http://localhost:${googlePort}`,
    SORTIES_OFFLINE: "true",
    // Nothing here is a secret: it only signs the sessions of this run.
    CLOUDFLARE_INCLUDE_PROCESS_ENV: "true",
    BETTER_AUTH_SECRET: "only-for-the-browser-tests-0123456789",
    GOOGLE_CLIENT_SECRET: "unused",
    ACCOUNTS_CLIENT_SECRET: "unused",
  },
  // The stand-in for Google listens on one port.
  fullyParallel: false,
  workers: 1,
  use: { timezoneId: "Europe/Paris" },
  projects: [
    // A new dev server compiles the app on its first load, and may reload pages
    // while it does. This gets it over with before the tests start.
    { name: "warm-up", testMatch: "warm-up.setup.ts", use },
    { name: "chromium", dependencies: ["warm-up"], use },
  ],
});
