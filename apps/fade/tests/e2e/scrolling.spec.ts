import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { fixture, openFolder } from "./folder";

/** The pages next to the photos, each longer than a window this low. */
const pages = [
  "/projects",
  "/settings",
  "/settings?section=shortcuts",
  "/plugins",
  "/plugins?show=marketplace",
] as const;

/** Turned over the page, as only that tells what a person can reach. */
const wheel = async (page: Page) => {
  await page.mouse.move(150, 200);
  await page.mouse.wheel(0, 10_000);
};

const scrolled = (page: Page) => page.evaluate(() => window.scrollY);

const isAtFoot = (page: Page) =>
  page.evaluate(() => {
    const { clientHeight, scrollHeight } = document.documentElement;
    return (
      window.scrollY > 0 && window.scrollY + clientHeight >= scrollHeight - 1
    );
  });

for (const [on, viewport] of [
  ["phone", { width: 320, height: 300 }],
  ["computer", { width: 1280, height: 300 }],
] as const) {
  test.describe(`in a low window of a ${on}`, () => {
    test.use({ viewport });

    for (const address of pages) {
      test(`${address} scrolls to its foot`, async ({ page }) => {
        await page.goto(address);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await expect(async () => {
          await wheel(page);
          expect(await isAtFoot(page)).toBe(true);
        }).toPass();
      });
    }
  });
}

test("the window stays still where photos are edited", async ({ page }) => {
  await openFolder(page, [fixture("_DSC0385.JPG")]);
  await wheel(page);
  expect(await scrolled(page)).toBe(0);
  const overflow = await page.evaluate(
    () => getComputedStyle(document.body).overflowY,
  );
  expect(overflow).toBe("hidden");
});
