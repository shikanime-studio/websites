import { devices } from "@playwright/test";
import { studioBrowserTests } from "@shikanime-studio/config/playwright";

const use = devices["Desktop Chrome"];

export default studioBrowserTests({
  app: "links",
  command: "pnpm db:migrate:local && pnpm dev",
  env: {
    CLOUDFLARE_INCLUDE_PROCESS_ENV: "true",
    // Nothing here is a secret, and nobody signs in.
    BETTER_AUTH_SECRET: "only-for-the-browser-tests-0123456789",
    ACCOUNTS_CLIENT_SECRET: "unused",
  },
  projects: [
    // A new dev server compiles the app on its first load, and may reload pages
    // while it does. This gets it over with before the tests start.
    { name: "warm-up", testMatch: "warm-up.setup.ts", use },
    { name: "chromium", dependencies: ["warm-up"], use },
  ],
});
