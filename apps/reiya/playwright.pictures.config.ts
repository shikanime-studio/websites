import { defineConfig } from "@playwright/test";
import { pictureRun } from "@shikanime-studio/config/picture-run";
import tests from "./playwright.config";

export default defineConfig(pictureRun(tests, { width: 960, height: 520 }));
