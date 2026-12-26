import { studioStylex } from "@shikanime-studio/design/vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [studioStylex()],
  test: {
    environment: "jsdom",
    include: ["src/**/*.spec.{ts,tsx}"],
  },
});
