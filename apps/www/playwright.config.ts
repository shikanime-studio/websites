import { answeredNo } from "@shikanime-studio/config/answered";
import { studioBrowserTests } from "@shikanime-studio/config/playwright";

/** Stands in for Mixpanel. A test that listens to it answers for it. */
export const MIXPANEL = "https://mixpanel.invalid";

export default studioBrowserTests({
  app: "www",
  env: {
    PUBLIC_MIXPANEL_TOKEN: "test",
    PUBLIC_MIXPANEL_API_HOST: MIXPANEL,
  },
  // Most tests are not about being asked, which would lie over the page.
  use: { storageState: answeredNo("www") },
});
