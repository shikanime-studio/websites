import type { PlaywrightTestConfig } from "@playwright/test";
import process from "node:process";
import { defineConfig } from "@playwright/test";
import z from "zod";

const env = z
  .object({
    CI: z
      .string()
      .transform((v) => v === "true")
      .default(false),
  })
  .parse(process.env);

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
  ...(env.CI && { workers: 2 }),
  // Longer than usual, as every photo that is drawn takes seconds there.
  timeout: 240_000,
  expect: { timeout: 60_000 },
  // One that passes only the second time is listed as flaky, with a trace.
  retries: env.CI ? 1 : 0,
  reporter: env.CI
    ? [["github"], ["list"], ["html", { open: "never" }]]
    : "list",
  use: {
    baseURL: "http://localhost:3000",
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
    command: "pnpm dev",
    url: "http://localhost:3000",
    reuseExistingServer: !env.CI,
    env: {
      VITE_MIXPANEL_TOKEN: "test",
      // Nobody answers there: a test does not wait for the network.
      VITE_MIXPANEL_API_HOST: "http://localhost:9",
    },
  },
});
