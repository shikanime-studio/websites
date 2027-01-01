import { expect, test } from "@playwright/test";
import { chooseInNavbar } from "@shikanime-studio/config/settings-page";
import {
  allPhotos,
  enter,
  fixture,
  leaveSettings,
  openFolder,
  openSettings,
  photo,
  press,
  slider,
  versions,
} from "../testings/folder";

const names = ["_DSC0385.JPG", "_DSC0455.JPG"] as const;

test("settings are a page, and the photos wait behind it", async ({ page }) => {
  await openFolder(page, names.map(fixture));
  await press(page, "Exposure", "ArrowRight", 4);
  // Left at once, so the edit still has to be saved from the other page.
  await openSettings(page);
  await expect(page).toHaveURL(/\/settings/);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await chooseInNavbar(page, "Dark");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  await leaveSettings(page);
  await expect(photo(page, names[0])).toBeVisible();
  await expect(versions(page)).toHaveCount(2);
  await expect(slider(page, "Exposure")).toHaveAttribute(
    "aria-valuenow",
    "0.2",
  );
});

test("each part of Fade has its section, and the way on keeps the place", async ({
  page,
}) => {
  await openFolder(page, [fixture(names[0])]);
  await enter(page, "Library");
  await openSettings(page);
  const list = page.getByRole("navigation", { name: "Settings" });
  await expect(
    list.getByRole("list", { name: "Fade" }).getByRole("link"),
  ).toContainText(["Keyboard shortcuts", "Drive", "Assistant"]);
  for (const name of ["Keyboard shortcuts", "Drive", "Assistant"]) {
    await list.getByRole("link", { name }).click();
    await expect(page.getByRole("heading", { level: 2, name })).toBeVisible();
  }
  await leaveSettings(page);
  await expect(allPhotos(page)).toBeVisible();
  await openSettings(page);
  // Modules has a page of its own, in the header.
  await expect(list.getByRole("link", { name: "Modules" })).toHaveCount(0);
});

test("connecting another app is found under Assistant, and leads back there", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto("/settings");
  const list = page.getByRole("navigation", { name: "Settings" });
  await expect(list.getByText(/Claude/)).toHaveCount(0);
  await list.getByRole("link", { name: "Assistant" }).click();
  const way = page.getByRole("link", { name: "Connect Claude or another app" });
  await way.click();
  await expect(
    page.getByText("Address for your assistant", { exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Assistant", exact: true }).click();
  await expect(way).toBeVisible();
});

test("a theme chosen before all apps shared one is kept", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() =>
    localStorage.setItem("fade-settings", JSON.stringify({ theme: "dark" })),
  );
  await page.reload();
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-theme", "dark");
  // What is chosen since is worth more.
  await page.goto("/settings");
  await chooseInNavbar(page, "Light");
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "light");
});

test("the browser's back button leads to the same photos", async ({ page }) => {
  await openFolder(page, [fixture(names[0])]);
  await enter(page, "Library");
  await openSettings(page);
  await page.goBack();
  await expect(allPhotos(page)).toBeVisible();
  await expect(page).toHaveURL(/photos=all/);

  // The search leads there too.
  await page.keyboard.press("Control+k");
  await page.keyboard.type("settings");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/photos=all/);
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 320, height: 640 },
    hasTouch: true,
    isMobile: true,
  });

  test("the settings fit, and lead back to the photo", async ({ page }) => {
    await openFolder(page, [fixture(names[0])]);
    await openSettings(page, "drive");
    await expect(
      page.getByRole("button", { name: "Connect drive" }),
    ).toBeVisible();
    const width = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(width).toBe(320);
    await page.getByRole("link", { name: "All settings" }).click();
    await expect(
      page.getByRole("navigation", { name: "Settings" }),
    ).toBeVisible();
    await leaveSettings(page);
    await expect(photo(page, names[0])).toBeVisible();
  });
});
