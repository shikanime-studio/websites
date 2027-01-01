import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

/**
 * What a pull request is held up for: Fade starts, opens photos, edits them and
 * keeps them, on a desk and on a phone, with WebGPU and without. Everything else runs once a day.
 */
const stories = [
  "smoke",
  "projects",
  "photo-edit-workflow",
  "edits",
  "rendering",
  "pixel-sort",
  "crop",
  "phone",
].map((name) => `${name}.spec.ts`);

const phone = { width: 390, height: 844 };

const [warmUp, chromium, firefox] = base.projects!;
const webgl = base.projects!.find(({ name }) => name === "webgl");

export default defineConfig({
  ...base,
  projects: [
    warmUp!,
    { ...chromium, testMatch: stories },
    { ...webgl, testMatch: "webgl.spec.ts" },
    {
      ...firefox,
      name: "firefox-phone",
      grep: /@phone/,
      use: { ...firefox!.use, viewport: phone, hasTouch: true },
    },
  ],
});
