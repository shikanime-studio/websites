import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { fixture, openFolder, photo, select } from "./folder";

const photos = ["_DSC0385.JPG", "_DSC0455.JPG"];

/** What the browser says about the folder. A click that asks changes it. */
async function permission(page: Page, answer: "granted" | "denied") {
  await page.addInitScript((answer) => {
    let state = "prompt";
    Object.assign(FileSystemHandle.prototype, {
      queryPermission: async () => state,
      requestPermission: async () => (state = answer),
    });
  }, answer);
}

test("a refresh leaves the folder and the photo open", async ({ page }) => {
  await openFolder(page, photos.map(fixture));
  await select(page, photos[1]!);
  await expect(photo(page, photos[1]!)).toBeVisible();

  await page.reload();
  await expect(photo(page, photos[1]!)).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole("button", { name: `Select ${photos[1]!}` }),
  ).toHaveAttribute("aria-current", "true");
});

test("one button asks again, and leads back to the same photo", async ({
  page,
}) => {
  await openFolder(page, photos.map(fixture));
  await select(page, photos[1]!);
  await expect(photo(page, photos[1]!)).toBeVisible();

  await permission(page, "granted");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  const reopen = page.getByRole("button", { name: "Reopen folder" });
  await expect(page.getByText("“shoot”")).toBeVisible();
  await expect(reopen).toBeInViewport();
  await reopen.click();
  await expect(photo(page, photos[1]!)).toBeVisible({ timeout: 20_000 });
});

test("someone who says no can still be asked again", async ({ page }) => {
  await openFolder(page, photos.map(fixture));
  await permission(page, "denied");
  await page.reload();
  const reopen = page.getByRole("button", { name: "Reopen folder" });
  await reopen.click();
  await expect(reopen).toBeVisible();
  await expect(photo(page, photos[0]!)).toHaveCount(0);
});
