import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { colorChart, grayRamp } from "./chart";
import { openFolder, press, slider } from "./folder";

/** The levels, and the sections that tools are in. */

const button = (page: Page, label: string) =>
  page.getByRole("button", { name: label, exact: true });

test("the levels are those of the photo as edited", async ({ page }) => {
  await openFolder(page, [grayRamp]);
  /** Where the middle of the levels of red is, from 0 to 255. */
  const middle = () =>
    page
      .locator("path[fill='#ff0000']")
      .first()
      .evaluate((path) => {
        const points = Array.from(
          path.getAttribute("d")!.matchAll(/L([\d.]+),([\d.]+)/g),
          ([, x, y]) => [Number(x), 100 - Number(y)] as const,
        );
        const all = points.reduce((sum, [, count]) => sum + count, 0);
        return points.reduce((sum, [x, count]) => sum + x * count, 0) / all;
      });
  await expect
    .poll(async () => Math.abs((await middle()) - 127.5))
    .toBeLessThan(5);
  await press(page, "Exposure", "ArrowRight", 20);
  await expect.poll(middle).toBeGreaterThan(140);
  await press(page, "Exposure", "ArrowLeft", 40);
  await expect.poll(middle).toBeLessThan(115);
});

test("a section that is closed stays closed", async ({ page }) => {
  await openFolder(page, [colorChart]);
  const section = button(page, "Light");
  await expect(slider(page, "Exposure")).toBeVisible();
  await section.click();
  await expect(slider(page, "Exposure")).toBeHidden();

  await openFolder(page, [colorChart]);
  await expect(slider(page, "Temperature")).toBeVisible();
  await expect(slider(page, "Exposure")).toBeHidden();
  await section.click();
  await expect(slider(page, "Exposure")).toBeVisible();
});
