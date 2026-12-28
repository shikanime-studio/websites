import { devices } from "@playwright/test";
import { studioBrowserTests } from "@shikanime-studio/config/playwright";
import { DriveOwner } from "./tests/e2e/drive-owner";
import { googlePort } from "./tests/e2e/google";
import { reiyaPort } from "./tests/e2e/reiya";

const use = devices["Desktop Chrome"];

export default studioBrowserTests({
  app: "sorties",
  // Accounts and Transfert too: the files of a shoot go through both.
  command: "node scripts/start-studio.mjs",
  env: {
    VITE_SITE: "http://localhost:3107",
    VITE_GOOGLE_API: `http://localhost:${googlePort}`,
    VITE_REIYA_SITE: `http://localhost:${reiyaPort}`,
    SORTIES_OFFLINE: "true",
    // Any value: the tests stand in for the map too.
    VITE_PUBLIC_GOOGLE_MAPS_KEY: "only-for-the-browser-tests",
    // Whose projects have a folder in Transfert.
    DRIVE_OWNERS: DriveOwner,
    // Nothing here is a secret: it only signs the sessions of this run.
    BETTER_AUTH_SECRET: "only-for-the-browser-tests-0123456789",
  },
  // The stand-ins for Google and Reiya listen on one port each.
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
