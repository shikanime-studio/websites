import type { PlaywrightTestConfig } from "@playwright/test";
import type { AppName } from "@shikanime-studio/design/ports";
import process from "node:process";
import { defineConfig, devices } from "@playwright/test";
import { developmentSite } from "@shikanime-studio/design/ports";

export interface BrowserTests extends Omit<PlaywrightTestConfig, "webServer"> {
  app: AppName;
  /** Starts the app, with what it needs before that. */
  command?: string;
  env?: Record<string, string>;
}

/** Tests an app of its own in `tests/e2e`, against a server it starts. */
export function studioBrowserTests({
  app,
  command = "pnpm dev",
  env = {},
  use,
  ...rest
}: BrowserTests) {
  const { CI } = process.env;
  const baseURL = developmentSite(app);
  return defineConfig({
    testDir: "./tests/e2e",
    fullyParallel: true,
    reporter: "list",
    use: { baseURL, trace: "on-first-retry", ...use },
    webServer: {
      command,
      url: baseURL,
      reuseExistingServer: !CI,
      env,
      timeout: 120_000,
    },
    projects: [
      {
        name: "chromium",
        use: { ...devices["Desktop Chrome"] },
      },
    ],
    ...rest,
  });
}
