import type { PlaywrightTestConfig } from "@playwright/test";
import process from "node:process";
import { defineConfig, devices } from "@playwright/test";

export interface BrowserTests extends Omit<PlaywrightTestConfig, "webServer"> {
  /** Every app has its own, so that all of them can be tested at once. */
  port: number;
  /** Starts the app, and has to serve it on `port`. */
  command: string;
  env?: Record<string, string>;
}

/** Tests an app of its own in `tests/e2e`, against a server it starts. */
export function studioBrowserTests({
  port,
  command,
  env = {},
  use,
  ...rest
}: BrowserTests) {
  const { CI } = process.env;
  const baseURL = `http://localhost:${String(port)}`;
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
