import { moduleTests } from "@shikanime-studio/config/vitest";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    ...moduleTests,
    globalSetup: "src/testings/set-up.ts",
    // Each test starts real programs, which takes longer on a busy computer.
    testTimeout: 20_000,
  },
});
