import type { Locator, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { fixture, openFolder, openSettings } from "./folder";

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

test("nothing is said where everything works, and the page shows it", async ({
  context,
  page,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/compatibility");
  await expect(features(page)).toHaveCount(6);
  await expect(features(page).getByText("Works", { exact: true })).toHaveCount(
    6,
  );
  await expect(
    page.getByText(/^Photos keep up to [\d,]+ pixels/),
  ).toBeVisible();

  await page.getByRole("button", { name: "Copy report" }).click();
  await expect(
    page.getByRole("region", { name: "Notifications" }).getByText("Copied"),
  ).toBeVisible();
  const report = await clipboard(page);
  expect(report).toContain(await page.evaluate(() => navigator.userAgent));
  expect(report.match(/: yes/g)).toHaveLength(6);

  // It was all tried by now, so a warning would be there.
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Projects" })
    .click();
  await expect(page.getByRole("heading", { name: "Projects" })).toBeVisible();
  await expect(page.getByText("Fade does not fully work")).toHaveCount(0);
});

test("the settings and the search lead there, and back to the photo", async ({
  page,
}) => {
  await openFolder(page, [fixture("_DSC0385.JPG")]);
  const heading = page.getByRole("heading", {
    name: "Compatibility",
    level: 1,
  });
  await openSettings(page);
  await page.getByRole("link", { name: "See what works" }).click();
  await expect(heading).toBeVisible();
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "shoot" })
    .click();

  await page.keyboard.press("Control+k");
  await page.keyboard.type("compatibility");
  await page.keyboard.press("Enter");
  await expect(heading).toBeVisible();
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
  await page.goto("/compatibility");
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
    await page.goto("/compatibility");
    await expect(features(page)).toHaveCount(6);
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
