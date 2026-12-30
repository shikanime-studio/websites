import type { PlaywrightTestConfig } from "@playwright/test";
import process from "node:process";

/**
 * Runs `tests/pictures` of an app instead of its tests, for `pnpm pictures`. It
 * takes the pictures of the guide and of the news again, after the app has
 * changed how it looks. `CHROMIUM` names a browser other than Playwright's.
 */
export function pictureRun(
  tests: PlaywrightTestConfig,
  viewport = { width: 1280, height: 800 },
): PlaywrightTestConfig {
  const { CHROMIUM } = process.env;
  return {
    ...tests,
    testDir: "./tests/pictures",
    testIgnore: [],
    retries: 0,
    fullyParallel: true,
    use: { ...tests.use, viewport, deviceScaleFactor: 2 },
    projects: (tests.projects ?? [])
      .filter(({ name }) => name === "chromium")
      .map(({ use }) => ({
        name: "pictures",
        use: {
          ...use,
          viewport,
          deviceScaleFactor: 2,
          launchOptions: {
            ...use?.launchOptions,
            ...(CHROMIUM && { executablePath: CHROMIUM }),
          },
        },
      })),
  };
}
