import { studioBrowserTests } from "@shikanime-studio/config/playwright";

export default studioBrowserTests({
  port: 3105,
  command: "pnpm dev --port 3105",
});
