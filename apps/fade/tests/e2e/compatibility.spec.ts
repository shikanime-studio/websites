import type { Locator, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { giveModel } from "./browser-model";
import {
  backToPhotos,
  fixture,
  openFolder,
  photo,
  search,
  toProjects,
} from "./folder";

/** Where all is well. What is missing is in any-browser.spec.ts. */

const features = (page: Page) =>
  page.getByRole("list", { name: "This browser" }).getByRole("listitem");

/** Where a browser takes what is copied, read back as a person would paste. */
const clipboard = (page: Page) =>
  page.evaluate(() => navigator.clipboard.readText());

const isInside = async (inner: Locator, width: number) => {
  const box = (await inner.boundingBox())!;
  return box.x >= 0 && box.x + box.width <= width;
};

test("nothing is said where everything works, and the settings show it", async ({
  context,
  page,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await giveModel(page, { state: "available", answers: [] });
  await page.goto("/settings");
  await expect(features(page)).toHaveCount(7);
  await expect(features(page).getByText("Works", { exact: true })).toHaveCount(
    7,
  );
  await expect(
    page.getByText(/^Photos keep up to [\d,]+ pixels/),
  ).toBeVisible();

  await page
    .getByRole("region", { name: "Compatibility" })
    .getByRole("button", { name: "Copy report" })
    .click();
  await expect(
    page.getByRole("region", { name: "Notifications" }).getByText("Copied"),
  ).toBeVisible();
  const report = await clipboard(page);
  expect(report).toContain(await page.evaluate(() => navigator.userAgent));
  expect(report.match(/: yes/g)).toHaveLength(7);

  // It was all tried by now, so a warning would be there.
  await toProjects(page);
  await expect(page.getByText("Fade does not fully work")).toHaveCount(0);
});

const title = (page: Page) =>
  page.getByRole("heading", { name: "Compatibility", level: 2 });

test("the search leads there, and back to the photo", async ({ page }) => {
  const name = "_DSC0385.JPG";
  await openFolder(page, [fixture(name)]);
  await search(page, "compatibility");
  await expect(title(page)).toBeInViewport();
  await expect(page).toHaveURL(/\/settings.*#compatibility$/);
  await backToPhotos(page).click();
  await expect(photo(page, name)).toBeVisible();
});

test("the address of its old page still leads there", async ({ page }) => {
  await page.goto("/compatibility");
  await expect(page).toHaveURL(/\/settings#compatibility$/);
  await expect(title(page)).toBeInViewport();
});

test("a graphics card that is refused is told from no WebGPU", async ({
  context,
  page,
}) => {
  await context.route(/images\.worker/, async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: `navigator.gpu.requestAdapter = async () => null;\n${await response.text()}`,
    });
  });
  await page.goto("/settings");
  await expect(
    page.getByText("This browser has WebGPU, but not for this graphics card."),
  ).toBeVisible();
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 320, height: 640 },
    hasTouch: true,
    isMobile: true,
  });

  test("the page fits, and the other browsers scroll by themselves", async ({
    page,
  }) => {
    await page.goto("/settings");
    await expect(features(page)).toHaveCount(7);
    const table = page.getByRole("region", { name: "Other browsers" });
    const last = table.getByRole("columnheader", { name: "iPhone, iPad" });
    expect(await isInside(last, 320)).toBe(false);
    await last.scrollIntoViewIfNeeded();
    expect(await isInside(last, 320)).toBe(true);
    // Which feature a row is about stays in sight.
    const row = table.getByRole("rowheader", { name: "Open a folder" });
    expect(await isInside(row, 320)).toBe(true);
    const width = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(width).toBe(320);
  });
});
