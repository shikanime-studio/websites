import { devices } from "@playwright/test";
import { answeredNo } from "@shikanime-studio/config/answered";
import { studioBrowserTests } from "@shikanime-studio/config/playwright";

const chrome = devices["Desktop Chrome"];

/** Stands in for Mixpanel. A test that listens to it answers for it. */
export const MIXPANEL = "https://mixpanel.invalid";

export default studioBrowserTests({
  app: "www",
  env: {
    PUBLIC_MIXPANEL_TOKEN: "test",
    PUBLIC_MIXPANEL_API_HOST: MIXPANEL,
  },
  projects: [
    // A new dev server compiles the site on its first load, and may reload pages
    // while it does. This gets it over with before the tests start.
    { name: "warm-up", testMatch: "warm-up.setup.ts", use: chrome },
    { name: "chromium", dependencies: ["warm-up"], use: chrome },
  ],
  // Most tests are not about being asked, which would lie over the page.
  use: { storageState: answeredNo("www") },
});
