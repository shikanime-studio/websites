import { test as setup } from "@playwright/test";

/** The first visit to a new dev server, which is slow. No test is about this. */
setup("the dev server compiles the app", async ({ page }) => {
  setup.setTimeout(180_000);
  for (const path of ["/", "/inbox", "/tickets/any", "/settings", "/guide"]) {
    await page.goto(path, { waitUntil: "networkidle" });
  }
});
