import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { colorsAt, fixture, openFolder, photo, press } from "./folder";

/**
 * Firefox forgets how a canvas was configured once its picture is taken out.
 * Chromium keeps it, so it is made to forget here.
 */
const forgetful = `{
  const transfer = OffscreenCanvas.prototype.transferToImageBitmap;
  OffscreenCanvas.prototype.transferToImageBitmap = function () {
    const picture = transfer.call(this);
    this.getContext("webgpu").unconfigure();
    return picture;
  };
}\n`;

/** Nothing is drawn from when the page says so, until it says otherwise. */
const failing = `{
  const transfer = OffscreenCanvas.prototype.transferToImageBitmap;
  let isBroken = false;
  new BroadcastChannel("gpu").onmessage = ({ data }) => (isBroken = data);
  OffscreenCanvas.prototype.transferToImageBitmap = function () {
    if (isBroken) throw new Error("The GPU is having a break");
    return transfer.call(this);
  };
}\n`;

const breakGpu = (page: Page, isBroken: boolean) =>
  page.evaluate(async (isBroken) => {
    const channel = new BroadcastChannel("gpu");
    channel.postMessage(isBroken);
    channel.close();
  }, isBroken);

const name = "_DSC0385.JPG";

test("edits are drawn where a canvas forgets its configuration", async ({
  page,
}) => {
  test.setTimeout(120_000);
  let workers = 0;
  await page.route(/images\.worker/, async (route) => {
    const response = await route.fetch();
    workers++;
    await route.fulfill({
      response,
      body: forgetful + (await response.text()),
    });
  });
  await openFolder(page, [fixture(name)]);
  expect(workers).toBeGreaterThan(0);

  const [before] = await colorsAt(page, name, [[0.5, 0.5]]);
  await press(page, "Exposure", "End");
  await expect
    .poll(async () => (await colorsAt(page, name, [[0.5, 0.5]]))[0])
    .not.toEqual(before);
  await expect(page.getByText("Edits are not shown")).toHaveCount(0);
});

test("a drawing that fails says why, and the next edit is drawn", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.route(/images\.worker/, async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: failing + (await response.text()) });
  });
  await openFolder(page, [fixture(name)]);
  const [before] = await colorsAt(page, name, [[0.5, 0.5]]);

  await breakGpu(page, true);
  await press(page, "Exposure", "End");
  await expect(
    page.getByText("the photo could not be drawn (The GPU is having a break)"),
  ).toBeVisible({ timeout: 20_000 });
  await breakGpu(page, false);
  await press(page, "Exposure", "ArrowLeft");
  await expect(photo(page, name)).toBeVisible();
  await expect
    .poll(async () => (await colorsAt(page, name, [[0.5, 0.5]]))[0])
    .not.toEqual(before);
});
