import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { colorsAt, fixture, openFolder, press } from "../testings/folder";

/** A graphics card that goes away while a photo is open. */

const name = "_DSC0385.JPG";

/**
 * The worker lets go of its graphics card when the page says so, whether it
 * draws with WebGPU or with WebGL.
 */
const fragile = `{
  const lose = new BroadcastChannel("lose-the-gpu");
  const request = globalThis.GPUAdapter?.prototype.requestDevice;
  if (request) {
    GPUAdapter.prototype.requestDevice = async function (...options) {
      const device = await request.apply(this, options);
      lose.addEventListener("message", () => device.destroy());
      void device.lost.then(() => lose.postMessage("lost"));
      return device;
    };
  }
  const getContext = OffscreenCanvas.prototype.getContext;
  OffscreenCanvas.prototype.getContext = function (kind, ...options) {
    const context = getContext.call(this, kind, ...options);
    if (kind !== "webgl2" || !context) return context;
    const loss = context.getExtension("WEBGL_lose_context");
    lose.addEventListener("message", () => loss.loseContext());
    this.addEventListener("webglcontextlost", () => lose.postMessage("lost"));
    return context;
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
    .poll(async () => Math.max(...(await color())))
    .toBeLessThan(Math.max(...before));
  await expect(page.getByText("Edits are not shown")).toHaveCount(0);
});
