import { componentTests } from "@shikanime-studio/config/vitest";
import typegpu from "unplugin-typegpu/vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [typegpu()],
  test: componentTests,
});
