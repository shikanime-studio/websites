import { offlineBrowserTests } from "@shikanime-studio/config/playwright";

export default offlineBrowserTests({
  app: "reiya",
  prepare: ["pnpm db:migrate:local", "pnpm db:seed"],
  env: {
    // Nothing here is a secret: it only signs the sessions of this run.
    BETTER_AUTH_SECRET: "only-for-the-browser-tests-0123456789",
    ACCOUNTS_CLIENT_SECRET: "unused",
  },
});
