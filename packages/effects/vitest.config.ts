import { fileURLToPath } from "node:url";
import { moduleTests } from "@shikanime-studio/config/vitest";
import typegpu from "unplugin-typegpu/vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [typegpu()],
  // As the sealed code of an effect gets it.
  resolve: {
    alias: {
      fade: fileURLToPath(new URL("src/fade.ts", import.meta.url)),
    },
  },
  test: {
    ...moduleTests,
    include: [...moduleTests.include, "own/**/*.spec.ts"],
  },
});
