import { test as setup } from "@playwright/test";
import { fixture, openFolder } from "./folder";

/** The first visit to a new dev server, which is slow. No test is about this. */
setup("the dev server compiles the app", async ({ page }) => {
  setup.setTimeout(300_000);
  // What the tests load besides the app.
  await page.goto("/projects");
  await page.evaluate(
    async (path) => void (await import(path)),
    "/tests/e2e/harness.ts",
  );
  await page.goto("/settings");
  await openFolder(page, [fixture("_DSC0385.JPG")]);
});
