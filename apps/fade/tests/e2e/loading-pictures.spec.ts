import { expect, test } from "@playwright/test";

test("each module has a ring in the place of its picture until it is drawn", async ({
  page,
}) => {
  test.slow();
  await page.goto("/modules");
  const card = page
    .getByRole("main")
    .getByRole("listitem")
    .filter({
      has: page.locator("[data-picture]"),
    });
  const place = card.first();
  const name = (await place.getAttribute("aria-label")) ?? "";
  const drawn = page.getByRole("img", { name: `The photo with ${name}` });
  await expect(drawn).toHaveCount(0);
  await expect(drawn).toBeVisible({ timeout: 60_000 });
  await expect(
    page.getByRole("listitem", { name, exact: true }).locator("[data-picture]"),
  ).toHaveCount(0);
});
