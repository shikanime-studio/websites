import { componentTests } from "@shikanime-studio/config/vitest";
import { defineConfig } from "vitest/config";
import { sealedModules } from "./src/vite";

export default defineConfig({
  plugins: [sealedModules()],
  test: componentTests({ pages: ["src/running.spec.ts"] }),
});
