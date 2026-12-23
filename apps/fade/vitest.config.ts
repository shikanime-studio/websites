import typegpu from "unplugin-typegpu/vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [typegpu()],
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
  },
});
