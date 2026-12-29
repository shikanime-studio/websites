import { offlineBrowserTests } from "@shikanime-studio/config/playwright";

/** Not the one of the other tests, who signs in with a password. */
export const DriveOwner = "offline-drive-owner@example.com";

export default offlineBrowserTests({
  app: "transfert",
  prepare: ["pnpm db:migrate:local", "node tests/e2e/seed.ts"],
  env: {
    CI: "true",
    // Nothing here is a secret: it only signs the sessions of this run.
    BETTER_AUTH_SECRET: "only-for-the-browser-tests-0123456789",
    ACCOUNTS_CLIENT_SECRET: "unused",
    DRIVE_OWNERS: DriveOwner,
  },
});
