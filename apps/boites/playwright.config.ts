import { studioBrowserTests } from "@shikanime-studio/config/playwright";
import { environment } from "./tests/e2e/environment";

export default studioBrowserTests({
  app: "boites",
  command: "pnpm db:migrate:local && pnpm dev",
  env: { ...environment, CLOUDFLARE_INCLUDE_PROCESS_ENV: "true" },
});
