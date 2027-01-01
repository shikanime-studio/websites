import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { warningSign } from "@shikanime-studio/config/attention";
import {
  colorsAt,
  enter,
  fixture,
  openFolder,
  openPanel,
  press,
  settled,
  slider,
  unfold,
} from "../testings/folder";
import { losing } from "../testings/without-gpu";

/** Editing in a browser that has no WebGPU, and draws with WebGL instead. */

const photo = fixture("_DSC0455.JPG");
const places = [
  [0.3, 0.3],
  [0.5, 0.5],
  [0.7, 0.6],
] as const;

const light = async (page: Page) =>
  (await colorsAt(page, photo.name, places))
    .flat()
    .reduce((sum, value) => sum + value, 0);

test.beforeEach(async ({ context, page }) => {
  // Without WebGPU, also where there is some.
  await losing(context, ["webgpu"]);
  await openFolder(page, [photo]);
});

test("a photo is edited and exported, as with WebGPU", async ({ page }) => {
  await settled(page, photo.name);
  const before = await light(page);
  await press(page, "Exposure", "ArrowRight", 8);
  await expect.poll(() => light(page)).toBeGreaterThan(before + 20);
  await expect(
    page.getByRole("img", { name: "Histogram", exact: true }),
  ).toBeVisible();

  const tools = await openPanel(page, "Export");
  const download = page.waitForEvent("download");
  await page.evaluate(() =>
    Reflect.deleteProperty(window, "showSaveFilePicker"),
  );
  await tools.getByRole("button", { name: "This device" }).click();
  expect((await download).suggestedFilename()).toBe("_DSC0455.jpg");
  await expect(warningSign(page)).toHaveCount(0);
});

test("an effect that WebGL can't draw is off, with the reason", async ({
  page,
}) => {
  await enter(page, "Effects");
  await unfold(page, "Pixel sort");
  const length = slider(page, "Length");
  await expect(length).toBeVisible();
  await length.focus();
  await expect(length).not.toBeFocused();
  await page.getByRole("button", { name: "Not in this browser" }).click();
  const why = page.getByRole("dialog", { name: "This effect can't be shown" });
  await expect(why).toContainText(/needs WebGPU.*use Chrome/);
});
