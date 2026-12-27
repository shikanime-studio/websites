import { moduleTests } from "@shikanime-studio/config/vitest";
import typegpu from "unplugin-typegpu/vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [typegpu()],
  test: {
    ...moduleTests,
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      // Tests and declarations are not executable TypeScript.
      exclude: ["src/**/*.spec.ts", "src/**/*.d.ts"],
      reporter: ["text"],
    },
  },
});
