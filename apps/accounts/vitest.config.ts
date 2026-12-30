import { componentTests } from "@shikanime-studio/config/vitest";
import { studioStylex } from "@shikanime-studio/design/vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [studioStylex()],
  test: componentTests({ pages: ["src/lib/draft.spec.ts"] }),
});
