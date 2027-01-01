import { test as setup } from "@playwright/test";
import { shownCards } from "../testings/cards";

/** The first visit to a new dev server, which is slow. No test is about this. */
setup("the dev server compiles the app", async ({ page }) => {
  setup.setTimeout(180_000);
  for (const path of [
    "/",
    "/explore",
    "/items/1",
    "/artists/1",
    "/your-merch",
    "/reports",
    "/settings",
  ]) {
    await page.goto(path, { waitUntil: "networkidle" });
  }
  await page.goto("/following", { waitUntil: "networkidle" });
  await page.reload({ waitUntil: "networkidle" });
  await shownCards(page.getByRole("tabpanel"));
});
