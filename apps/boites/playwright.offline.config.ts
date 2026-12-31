import { offlineBrowserTests } from "@shikanime-studio/config/playwright";
import { environment } from "./tests/testings/environment";

export default offlineBrowserTests({
  app: "boites",
  prepare: ["pnpm db:migrate:local"],
  env: environment,
});
