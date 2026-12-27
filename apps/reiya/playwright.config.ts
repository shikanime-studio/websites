import { studioBrowserTests } from "@shikanime-studio/config/playwright";

export default studioBrowserTests({
  port: 3103,
  command: "pnpm dev --port 3103 --strictPort",
});
