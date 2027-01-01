import { expect, test as setup } from "@playwright/test";
import { fixture, openFolder } from "../testings/folder";

/** The first visit to a new dev server, which is slow. No test is about this. */
setup("the dev server compiles the app", async ({ page }) => {
  setup.setTimeout(300_000);
  // What the tests load besides the app. The page may reload meanwhile, as it
  // starts the worker, whose packages are compiled then.
  await expect(async () => {
    await page.goto("/");
    await page.evaluate(
      async (path) => void (await import(path)),
      "/tests/testings/harness.ts",
    );
  }).toPass();
  // A reload that is still under way would call this visit off.
  await expect(async () => {
    await page.goto("/settings");
  }).toPass();
  await openFolder(page, [fixture("_DSC0385.JPG")]);
});
