// Brings the types of the matchers that the setup adds.
import type {} from "@testing-library/jest-dom/vitest";
import type { ViteUserConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

type Tests = NonNullable<ViteUserConfig["test"]>;

/** Tests of what has no page: rules, files, addresses. */
export const moduleTests = {
  environment: "node",
  include: ["src/**/*.spec.{ts,tsx}"],
} satisfies Tests;

/** Tests of React components, each on a clean page. */
export const componentTests = {
  environment: "jsdom",
  include: ["src/**/*.spec.{ts,tsx}"],
  setupFiles: [fileURLToPath(new URL("vitest.setup.ts", import.meta.url))],
} satisfies Tests;
