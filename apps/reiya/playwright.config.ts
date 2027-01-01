import { devices } from "@playwright/test";
import { studioBrowserTests } from "@shikanime-studio/config/playwright";

const use = devices["Desktop Chrome"];

export default studioBrowserTests({
  app: "reiya",
  command: "pnpm db:migrate:local && pnpm db:seed && pnpm dev",
  env: {
    CLOUDFLARE_INCLUDE_PROCESS_ENV: "true",
    // Nothing here is a secret: who signs in here is made up.
    BETTER_AUTH_SECRET: "only-for-the-browser-tests-0123456789",
    ACCOUNTS_CLIENT_SECRET: "unused",
  },
  projects: [
    // A new dev server compiles the app on its first load, and may reload pages
    // while it does. This gets it over with before the tests start.
    { name: "warm-up", testMatch: "warm-up.setup.ts", use },
    {
      name: "chromium",
      dependencies: ["warm-up"],
      testIgnore: "own-merch.spec.ts",
      use,
    },
    // It adds merch, and the others count what there is.
    {
      name: "own merch",
      dependencies: ["chromium"],
      testMatch: "own-merch.spec.ts",
      use,
    },
  ],
});
