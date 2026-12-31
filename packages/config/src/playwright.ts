import type { PlaywrightTestConfig } from "@playwright/test";
import type { AppName } from "@shikanime-studio/design/ports";
import process from "node:process";
import { defineConfig, devices } from "@playwright/test";
import { developmentSite } from "@shikanime-studio/design/ports";

export interface BrowserTests extends PlaywrightTestConfig {
  app: AppName;
  /** Starts the app, with what it needs before that. */
  command?: string;
  /** A page that tells that the server is up, if the first one leads away. */
  firstPage?: string;
  env?: Record<string, string>;
}

/** Tests an app of its own in `tests/e2e`, against a server it starts. */
export function studioBrowserTests({
  app,
  command = "pnpm dev",
  env = {},
  firstPage,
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
      url: firstPage ? new URL(firstPage, baseURL).href : baseURL,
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

/**
 * Tests an app as people get it, with its worker, which only a build has. The
 * tests are in `tests/offline`, and the app stands next to its development
 * server, 1000 ports further.
 */
export function offlineBrowserTests({
  app,
  prepare = [],
  env,
  use,
  ...rest
}: Omit<BrowserTests, "command"> & {
  /** What the app needs before it is built. */
  prepare?: readonly string[];
}) {
  const { port } = new URL(developmentSite(app));
  const own = String(Number(port) + 1000);
  const baseURL = `http://localhost:${own}`;
  return studioBrowserTests({
    app,
    command: "",
    testDir: "./tests/offline",
    outputDir: "./test-results/offline",
    use: { baseURL, ...use },
    ...rest,
    webServer: {
      command: [
        ...prepare,
        "pnpm build",
        // Only here, as a build would write the whole environment in a file.
        `CLOUDFLARE_INCLUDE_PROCESS_ENV=true pnpm preview --port ${own}`,
      ].join(" && "),
      url: `${baseURL}/site.webmanifest`,
      reuseExistingServer: false,
      env: { VITE_SITE: baseURL, ...env },
      timeout: 180_000,
    },
  });
}
