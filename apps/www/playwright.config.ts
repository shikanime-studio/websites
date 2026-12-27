import { studioBrowserTests } from "@shikanime-studio/config/playwright";

export default studioBrowserTests({
  port: 3106,
  command: "pnpm dev --port 3106",
});
