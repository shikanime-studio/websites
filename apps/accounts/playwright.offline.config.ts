import { offlineBrowserTests } from "@shikanime-studio/config/playwright";
import { secret } from "./tests/testings/secret";

export default offlineBrowserTests({
  app: "accounts",
  prepare: ["pnpm db:migrate:local"],
  env: {
    BETTER_AUTH_SECRET: secret,
    ACCOUNTS_CLIENT_SECRET: "unused",
    GOOGLE_CLIENT_SECRET: "unused",
  },
});
