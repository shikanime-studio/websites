import { studioBrowserTests } from "@shikanime-studio/config/playwright";

export default studioBrowserTests({
  app: "reiya",
  command: "pnpm db:migrate:local && pnpm db:seed && pnpm dev",
});
