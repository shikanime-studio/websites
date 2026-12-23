import typegpu from "unplugin-typegpu/vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [typegpu()],
  test: {
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      // Tests and declarations are not executable TypeScript.
      exclude: ["src/**/*.test.ts", "src/**/*.d.ts"],
      reporter: ["text"],
    },
  },
});
