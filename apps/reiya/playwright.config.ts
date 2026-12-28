import { devices } from "@playwright/test";
import { studioBrowserTests } from "@shikanime-studio/config/playwright";

const use = devices["Desktop Chrome"];

export default studioBrowserTests({
  app: "reiya",
  command: "pnpm db:migrate:local && pnpm db:seed && pnpm dev",
  projects: [
    // A new dev server compiles the app on its first load, and may reload pages
    // while it does. This gets it over with before the tests start.
    { name: "warm-up", testMatch: "warm-up.setup.ts", use },
    { name: "chromium", dependencies: ["warm-up"], use },
  ],
});
