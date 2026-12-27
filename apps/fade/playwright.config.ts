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

export default defineConfig({
  testDir: "./tests/e2e",
  // It is switched off. See playwright.google.config.ts.
  testIgnore: "google-drive.spec.ts",
  use: {
    baseURL: "http://localhost:3000",
  },
  projects: [
    {
      name: "chromium",
      use: {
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
      },
    },
    // Playwright's builds of these have no WebGPU on Linux, so they are only
    // asked for what Fade does without it.
    ...(["firefox", "webkit"] as const).map((browserName) => ({
      name: browserName,
      testMatch: "any-browser.spec.ts",
      use: { browserName },
    })),
  ],
  webServer: {
    command: "pnpm dev",
    url: "http://localhost:3000",
    reuseExistingServer: env.CI,
    env: {
      VITE_MIXPANEL_TOKEN: "test",
      VITE_MIXPANEL_API_HOST: "https://api-eu.mixpanel.com",
    },
  },
});
