import { devices } from "@playwright/test";
import { studioBrowserTests } from "@shikanime-studio/config/playwright";

const use = devices["Desktop Chrome"];

export default studioBrowserTests({
  app: "docs",
  projects: [
    // A new dev server reads the code of all packages for the first page that
    // describes some of it. This gets it over with before the tests start.
    { name: "warm-up", testMatch: "warm-up.setup.ts", use },
    { name: "chromium", dependencies: ["warm-up"], use },
  ],
});
