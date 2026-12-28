import { offlineBrowserTests } from "@shikanime-studio/config/playwright";

export default offlineBrowserTests({
  app: "reiya",
  prepare: ["pnpm db:migrate:local", "pnpm db:seed"],
});
