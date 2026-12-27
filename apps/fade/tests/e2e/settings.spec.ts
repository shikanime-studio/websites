import { expect, test } from "@playwright/test";
import {
  enter,
  fixture,
  leaveSettings,
  openFolder,
  openSettings,
  photo,
  press,
  slider,
  versions,
} from "./folder";

const names = ["_DSC0385.JPG", "_DSC0455.JPG"] as const;

test.beforeEach(() => {
  test.setTimeout(120_000);
});

test("settings are a page, and the photos wait behind it", async ({ page }) => {
  await openFolder(page, names.map(fixture));
  await press(page, "Exposure", "ArrowRight", 4);
  // Left at once, so the edit still has to be saved from the other page.
  await openSettings(page);
  await expect(page).toHaveURL(/\/settings/);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await expect(page.getByRole("radio", { name: "System" })).toBeChecked();
  await page.getByRole("radio", { name: "Dark" }).click();
  await expect(page.getByRole("radio", { name: "Dark" })).toBeChecked();

  await leaveSettings(page);
  await expect(photo(page, names[0])).toBeVisible({ timeout: 20_000 });
  await expect(versions(page)).toHaveCount(2);
  await expect(slider(page, "Exposure")).toHaveAttribute(
    "aria-valuenow",
    "0.2",
  );
});

test("the browser's back button leads to the same workspace", async ({
  page,
}) => {
  await openFolder(page, [fixture(names[0])]);
  await enter(page, "Library");
  await openSettings(page);
  await page.goBack();
  await expect(page.getByRole("group", { name: "All photos" })).toBeVisible();
  await expect(page).toHaveURL(/workspace=library/);

  // The search leads there too.
  await page.keyboard.press("Control+k");
  await page.keyboard.type("settings");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await leaveSettings(page);
  await expect(page).toHaveURL(/workspace=library/);
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 320, height: 640 },
    hasTouch: true,
    isMobile: true,
  });

  test("the settings fit, and lead back to the photo", async ({ page }) => {
    await openFolder(page, [fixture(names[0])]);
    await openSettings(page);
    await expect(
      page.getByRole("button", { name: "Connect drive" }),
    ).toBeVisible();
    const width = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(width).toBe(320);
    await leaveSettings(page);
    await expect(photo(page, names[0])).toBeVisible({ timeout: 20_000 });
  });
});
