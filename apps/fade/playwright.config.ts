import type { PlaywrightTestConfig } from "@playwright/test";
import { randomUUID } from "node:crypto";
import process from "node:process";
import { defineConfig } from "@playwright/test";
import { answeredNo } from "@shikanime-studio/config/answered";
import { developmentSite } from "@shikanime-studio/design/ports";

const { CI } = process.env;
const isCI = CI === "true";
const url = developmentSite("fade");

const chromium: PlaywrightTestConfig["use"] = {
  browserName: "chromium",
  launchOptions: {
    // Draw with WebGPU in software, so rendering is tested without a GPU.
    args: [
      "--enable-unsafe-webgpu",
      "--enable-unsafe-swiftshader",
      "--enable-features=Vulkan",
      "--use-webgpu-adapter=swiftshader",
      "--use-vulkan=swiftshader",
      "--use-angle=swiftshader",
    ],
  },
};

export default defineConfig({
  testDir: "./tests/e2e",
  // It is switched off. See playwright.google.config.ts.
  testIgnore: "google-drive.spec.ts",
  // Without a GPU the processor draws, and two tests keep it busy.
  ...(isCI && { workers: 2 }),
  // Longer than usual, as every photo that is drawn takes seconds there.
  timeout: 240_000,
  expect: { timeout: 60_000 },
  // One that passes only the second time is listed as flaky, with a trace.
  retries: isCI ? 1 : 0,
  reporter: isCI ? [["github"], ["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: url,
    // Most tests are not about being asked, which would lie over the photo.
    storageState: answeredNo("fade"),
    trace: "on-first-retry",
    // Without a GPU, a dot that pulses keeps every processor busy.
    contextOptions: { reducedMotion: "reduce" },
  },
  projects: [
    // A new dev server compiles the app on its first load, and may reload pages
    // while it does. This gets it over with before the tests start.
    { name: "warm-up", testMatch: "warm-up.setup.ts", use: chromium },
    { name: "chromium", dependencies: ["warm-up"], use: chromium },
    // Playwright's builds of these have no WebGPU on Linux, so they are only
    // asked for what Fade does without it.
    ...(["firefox", "webkit"] as const).map((browserName) => ({
      name: browserName,
      dependencies: ["warm-up"],
      testMatch: "any-browser.spec.ts",
      use: { browserName },
    })),
  ],
  webServer: {
    command: "pnpm db:migrate:local && pnpm dev",
    url,
    reuseExistingServer: !isCI,
    env: {
      // Wrangler asks before it migrates, unless nobody is there to answer.
      CI: "true",
      CLOUDFLARE_INCLUDE_PROCESS_ENV: "true",
      ACCOUNTS_CLIENT_SECRET: randomUUID(),
      BETTER_AUTH_SECRET: randomUUID(),
      VITE_MIXPANEL_TOKEN: "test",
      // Nobody answers there: a test does not wait for the network.
      VITE_MIXPANEL_API_HOST: "http://localhost:9",
    },
  },
});
