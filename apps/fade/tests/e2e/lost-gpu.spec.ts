import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { colorsAt, fixture, openFolder, press } from "./folder";

/** A graphics card that goes away while a photo is open. */

const name = "_DSC0385.JPG";

/** The worker lets go of its device when the page says so. */
const fragile = `{
  const request = GPUAdapter.prototype.requestDevice;
  const lose = new BroadcastChannel("lose-the-gpu");
  GPUAdapter.prototype.requestDevice = async function (...options) {
    const device = await request.apply(this, options);
    lose.addEventListener("message", () => device.destroy());
    void device.lost.then(() => lose.postMessage("lost"));
    return device;
  };
}\n`;

const lose = (page: Page) =>
  page.evaluate(async () => {
    const channel = new BroadcastChannel("lose-the-gpu");
    const isLost = new Promise((done) =>
      channel.addEventListener("message", done, { once: true }),
    );
    channel.postMessage("lose");
    await isLost;
    channel.close();
  });

test("the next edit is drawn after the GPU is lost", async ({ page }) => {
  test.setTimeout(120_000);
  await page.route(/images\.worker/, async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: fragile + (await response.text()) });
  });
  await openFolder(page, [fixture(name)]);
  const color = async () => (await colorsAt(page, name, [[0.5, 0.5]]))[0]!;
  const before = await color();
  await press(page, "Exposure", "End");
  await expect.poll(color).not.toEqual(before);

  await lose(page);
  await press(page, "Exposure", "Home");
  await expect
    .poll(async () => Math.max(...(await color())), { timeout: 20_000 })
    .toBeLessThan(Math.max(...before));
  await expect(page.getByText("Edits are not shown")).toHaveCount(0);
});
