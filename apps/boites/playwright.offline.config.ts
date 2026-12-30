import { offlineBrowserTests } from "@shikanime-studio/config/playwright";
import { environment } from "./tests/e2e/environment";

export default offlineBrowserTests({
  app: "boites",
  prepare: ["pnpm db:migrate:local"],
  env: environment,
});
