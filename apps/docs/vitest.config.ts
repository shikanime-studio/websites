import { componentTests } from "@shikanime-studio/config/vitest";
import { markdown } from "@shikanime-studio/markdown/vite";
import { defineConfig } from "vitest/config";
import { drawn, readPage } from "./src/lib/text/read-page";

export default defineConfig({
  plugins: [markdown({ read: readPage, drawn })],
  test: componentTests({ pages: ["src/lib/text/diagrams.spec.ts"] }),
});
