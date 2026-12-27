import { studioBrowserTests } from "@shikanime-studio/config/playwright";

export default studioBrowserTests({
  port: 3104,
  command: "pnpm exec docusaurus start --port=3104 --no-open",
});
