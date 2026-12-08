import { defineConfig } from "vitest/config";

/**
 * Unit and component tests only. The browser-level story lives in
 * `tests/e2e` under Playwright; these two layers do not overlap on purpose —
 * vitest here proves *rules*, playwright proves *clicks*.
 */
export default defineConfig({
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
  },
});
