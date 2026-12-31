import { test as setup } from "@playwright/test";

/** The first visit to a new dev server, which is slow. No test is about this. */
setup("the dev server compiles the site", async ({ page }) => {
  setup.setTimeout(180_000);
  for (const path of ["/", "/legal/terms/"]) {
    await page.goto(path, { waitUntil: "networkidle" });
    await page.reload({ waitUntil: "networkidle" });
  }
});
