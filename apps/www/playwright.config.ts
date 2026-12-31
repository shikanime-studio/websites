import { devices } from "@playwright/test";
import { studioBrowserTests } from "@shikanime-studio/config/playwright";

const chrome = devices["Desktop Chrome"];

export default studioBrowserTests({
  app: "www",
  projects: [
    // A new dev server compiles the site on its first load, and may reload pages
    // while it does. This gets it over with before the tests start.
    { name: "warm-up", testMatch: "warm-up.setup.ts", use: chrome },
    { name: "chromium", dependencies: ["warm-up"], use: chrome },
  ],
});
