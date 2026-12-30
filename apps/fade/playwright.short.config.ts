import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

/**
 * What a pull request is held up for: Fade starts, opens photos, edits them and
 * keeps them, on a desk and on a phone. Everything else runs once a day.
 */
const stories = [
  "smoke",
  "projects",
  "photo-edit-workflow",
  "edits",
  "rendering",
  "crop",
  "phone",
].map((name) => `${name}.spec.ts`);

const phone = { width: 390, height: 844 };

const [warmUp, chromium, firefox] = base.projects!;

export default defineConfig({
  ...base,
  projects: [
    warmUp!,
    { ...chromium, testMatch: stories },
    {
      ...firefox,
      name: "firefox-phone",
      grep: /@phone/,
      use: { ...firefox!.use, viewport: phone, hasTouch: true },
    },
  ],
});
