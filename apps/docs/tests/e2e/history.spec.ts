import { expect, test } from "@playwright/test";

test("the history shows its years, and its drawings say what they show", async ({
  page,
}) => {
  await page.goto("/platform/history/");
  const steps = page.locator(".timeline__step");
  await expect(steps).not.toHaveCount(0);
  // Each year adds a part to the logo, which the last one completes.
  const count = await steps.count();
  for (let index = 0; index < count; index += 1) {
    await expect(steps.nth(index).locator("[data-built=true]")).toHaveCount(
      index + 1,
    );
  }
  await expect(steps.last().locator("[data-built=false]")).toHaveCount(0);

  const drawings = page.locator(".drawing");
  await expect(drawings).not.toHaveCount(0);
  for (const drawing of await drawings.all()) {
    await expect(drawing.getByRole("img")).toHaveAccessibleName(/\w+/);
  }
});
