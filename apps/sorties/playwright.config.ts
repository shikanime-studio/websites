import { defineConfig, devices } from "@playwright/test";

const port = 3103;
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: "./tests/e2e",
  // The specs share one dev D1 database, so parallel writers collide and a
  // create returns 500 instead of a link. Serial is slower and honest.
  fullyParallel: false,
  workers: 1,
  // A dev server compiles on first request per route, which routinely exceeds
  // a default 30s budget on a cold cache. The suite measures behavior, not
  // compilation, so the budget is generous and the run is serial.
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: "list",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  webServer: {
    // The dev server answers the worker routes the tests need; the warm step
    // compiles every page once before the first assertion, so no test races the
    // bundler and mistakes a slow first paint for a broken page.
    command:
      "pnpm dev --port 3103 --strictPort & pnpm exec tsx scripts/warm.ts; wait",
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
