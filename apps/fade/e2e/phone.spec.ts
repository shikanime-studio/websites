import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { fixture, openFolder, photo, slider } from "./folder";

/** Editing on a phone held upright, with fingers only. */

const camera = fixture("_DSC0385.JPG");
const other = fixture("_DSC0455.JPG");

test.use({
  viewport: { width: 390, height: 700 },
  hasTouch: true,
  isMobile: true,
});

test.beforeEach(() => {
  test.setTimeout(120000);
});

/** A finger that goes down, moves in steps, and lifts, as the browser sees it. */
async function swipe(
  page: Page,
  from: { x: number; y: number },
  by: { x: number; y: number },
) {
  const client = await page.context().newCDPSession(page);
  const touch = (
    type: "touchStart" | "touchMove" | "touchEnd",
    touchPoints: Array<{ x: number; y: number }>,
  ) => client.send("Input.dispatchTouchEvent", { type, touchPoints });
  await touch("touchStart", [from]);
  const steps = 10;
  for (let i = 1; i <= steps; i++) {
    await touch("touchMove", [
      { x: from.x + (by.x * i) / steps, y: from.y + (by.y * i) / steps },
    ]);
  }
  await touch("touchEnd", []);
}

const middleOf = async (page: Page, name: string) => {
  const box = (await slider(page, name).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

const tab = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Tools" }).getByRole("button", { name });

test("a tab takes one tool, and a second tap puts it away", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  const shown = photo(page, camera.name);
  const whole = (await shown.boundingBox())!;
  const { width, height } = page.viewportSize()!;

  await tab(page, "Adjust").tap();
  const sheet = page.getByRole("region", { name: "Adjust" });
  await expect(slider(page, "Exposure")).toBeVisible();
  await expect
    .poll(async () => (await shown.boundingBox())!.height)
    .toBeLessThan(whole.height);
  const [above, tools, tabs] = [
    (await shown.boundingBox())!,
    (await sheet.boundingBox())!,
    (await tab(page, "Adjust").boundingBox())!,
  ];
  expect(above.y + above.height).toBeLessThanOrEqual(tools.y);
  expect(tools.width).toBe(width);
  expect(tabs.y + tabs.height).toBeCloseTo(height, 0);

  await tab(page, "Presets").tap();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Punchy" })).toBeVisible();

  await tab(page, "Presets").tap();
  await expect
    .poll(async () => (await shown.boundingBox())!.height)
    .toBeCloseTo(whole.height, 0);
});

test("the crop tab starts cropping, and Done ends it", async ({ page }) => {
  await openFolder(page, [camera]);
  await tab(page, "Crop").tap();
  await expect(slider(page, "Straighten")).toBeVisible();
  await expect(slider(page, "Crop left")).toBeVisible();

  await page.getByRole("button", { name: "Done", exact: true }).tap();
  await expect(tab(page, "Crop")).toHaveAttribute("aria-expanded", "false");
  await expect(slider(page, "Straighten")).toHaveCount(0);
});

test("a finger moves a slider across, and scrolls the tools up", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  await tab(page, "Crop").tap();
  const straighten = slider(page, "Straighten");
  await expect(straighten).toHaveAttribute("aria-valuenow", "0");

  await swipe(page, await middleOf(page, "Straighten"), { x: 80, y: 6 });
  const value = async () =>
    Number(await straighten.getAttribute("aria-valuenow"));
  await expect.poll(value).toBeGreaterThan(5);

  const place = async () => (await straighten.boundingBox())!.y;
  const [turned, y] = [await value(), await place()];
  const { width } = page.viewportSize()!;
  await swipe(page, { x: width / 4, y: y - 20 }, { x: 0, y: -120 });
  await expect.poll(place).toBeLessThan(y - 50);
  expect(await value()).toBe(turned);
});

test("a finger that sweeps across a photo goes to the next", async ({
  page,
}) => {
  await openFolder(page, [camera, other]);
  const box = (await photo(page, camera.name).boundingBox())!;
  const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };

  await swipe(page, middle, { x: -20, y: -90 });
  await expect(photo(page, camera.name)).toBeVisible();

  await swipe(page, middle, { x: -120, y: 10 });
  await expect(photo(page, other.name)).toBeVisible();
  await swipe(page, middle, { x: 120, y: 10 });
  await expect(photo(page, camera.name)).toBeVisible();
});
