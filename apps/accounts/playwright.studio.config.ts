import process from "node:process";
import { devices } from "@playwright/test";
import { answeredNo } from "@shikanime-studio/config/answered";
import { studioBrowserTests } from "@shikanime-studio/config/playwright";
import { DriveOwners } from "./tests/studio/drive-owner";

const { CI } = process.env;

const use = {
  ...devices["Desktop Chrome"],
  // Most tests are not about being asked, which would lie over the page.
  storageState: answeredNo("accounts"),
  // Fade draws with WebGPU, in software, as there may be no graphics card.
  launchOptions: {
    args: [
      "--enable-unsafe-webgpu",
      "--enable-unsafe-swiftshader",
      "--enable-features=Vulkan",
      "--use-webgpu-adapter=swiftshader",
      "--use-vulkan=swiftshader",
      "--use-angle=swiftshader",
    ],
  },
  contextOptions: { reducedMotion: "reduce" as const },
};

const studio = studioBrowserTests({
  app: "accounts",
  command: "node scripts/start-studio.mjs",
  env: { DRIVE_OWNERS: Object.values(DriveOwners).join(",") },
  testDir: "./tests/studio",
  outputDir: "./test-results/studio",
  // Every app runs here at once, and compiles what is asked of it.
  workers: 1,
  timeout: 180_000,
  expect: { timeout: 30_000 },
  projects: [
    { name: "warm-up", testMatch: "warm-up.setup.ts", use },
    { name: "chromium", dependencies: ["warm-up"], use },
  ],
});

export default {
  ...studio,
  webServer: {
    ...[studio.webServer].flat()[0],
    reuseExistingServer: !CI,
    timeout: 600_000,
  },
};
