import { expect, test } from "@playwright/test";

test("the pages that show code, options and diagrams open", async ({
  page,
}) => {
  test.setTimeout(120_000);
  for (const path of ["/design/components/panel/", "/platform/system-map/"]) {
    await page.goto(path, { waitUntil: "networkidle", timeout: 60_000 });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
});
