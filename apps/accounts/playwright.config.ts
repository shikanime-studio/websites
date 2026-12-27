import { studioBrowserTests } from "@shikanime-studio/config/playwright";

export default studioBrowserTests({
  port: 3101,
  command: "pnpm db:migrate:local && pnpm dev --port 3101 --strictPort",
  env: { VITE_SITE: "http://localhost:3101" },
});
