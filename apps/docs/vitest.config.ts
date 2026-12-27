import { moduleTests } from "@shikanime-studio/config/vitest";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { ...moduleTests, include: ["*.spec.ts", ...moduleTests.include] },
});
