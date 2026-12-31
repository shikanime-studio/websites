import { studioBrowserTests } from "@shikanime-studio/config/playwright";
import { googleHere } from "@shikanime-studio/config/stand-in";
import { environment } from "./tests/testings/environment";

export default studioBrowserTests({
  app: "boites",
  command: "pnpm db:migrate:local && pnpm dev",
  env: {
    ...environment,
    CLOUDFLARE_INCLUDE_PROCESS_ENV: "true",
    VITE_GOOGLE_API: googleHere,
  },
});
