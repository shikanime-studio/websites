import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

/** Fade with Google Drive switched on, which it is not for anyone yet. */

const url = "http://localhost:3010";
const { webServer } = base;
const server = Array.isArray(webServer) ? webServer[0] : webServer;

export default defineConfig({
  ...base,
  testIgnore: [],
  testMatch: "google-drive.spec.ts",
  use: { ...base.use, baseURL: url },
  webServer: {
    ...server,
    command: "pnpm dev --port 3010",
    url,
    env: { ...server?.env, VITE_GOOGLE_DRIVE: "true" },
  },
});
